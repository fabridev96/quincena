import { existsSync } from "node:fs";

import {
  type BuiltTx,
  MeshWallet,
  type NetworkInput,
  output,
  type PartEntry,
  TxBuilder,
  validity,
  YaciProvider,
} from "@meshsdk/core";
import { cancelParts, claimParts, vestingDatumToData } from "@contracts-library/meshjs";
import { config as loadDotenv } from "dotenv";
import { beforeAll, describe, expect, it } from "vitest";

import { resolveNetwork } from "../node/index.js";
import { paymentKeyOf } from "./address.js";
import { LOVELACE, quantityOf } from "./assets.js";
import { hasBundledBlueprint } from "./blueprint.js";
import type { Deployment } from "./certificate.js";
import { waitForTx, waitUntil } from "./chain.js";
import { balanceOf, type Deposit } from "./deposit.js";
import { Quincena } from "./quincena.js";
import { launchSettings, ProtocolSettings } from "./settings.js";
import type { DepositTerms } from "./terms.js";

// The whole story on a real local devnet (Yaci DevKit): a client locks the pay,
// a contractor claims it, and the client recovers what was left. Every attack
// must be rejected by the contracts, not by our own checks.
//
// It runs only when a devnet is up (INDEXER_URL) and the on-chain code is
// built. `just test` starts a devnet for it.

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();
const requireDevnet = (process.env.CARDANO_INIT_REQUIRE_DEVNET ?? "").trim() !== "";

if (requireDevnet && indexerUrl !== "" && !hasBundledBlueprint()) {
  it("needs the on-chain code (CARDANO_INIT_REQUIRE_DEVNET is set)", () => {
    throw new Error("A devnet is up, but no blueprint is bundled. Run `just build`.");
  });
}

const SECOND = 1_000;
const START_DELAY = 40 * SECOND;
const PERIOD = 60 * SECOND;
const CLAIM_WINDOW = 10 * SECOND;
const PAY = 1_000_000_000n; // 1,000 ada
const FEE = 10_000_000n; // 1%

/** What a transaction part is: "output", "guard"… */
const kindOf = (part: PartEntry) => (part && "kind" in part ? part.kind : null);

describe.runIf(canRun)("Quincena on a devnet", () => {
  let provider: YaciProvider;
  let network: NetworkInput;
  let admin: MeshWallet, client: MeshWallet, contractor: MeshWallet;
  let settings: ProtocolSettings;
  let deployment: Deployment;
  let terms: DepositTerms;
  // Certificates: one deposit is claimed, the other one is abandoned.
  let claimed: string, abandoned: string;

  const addressOf = (wallet: MeshWallet) => wallet.getChangeAddress();
  const as = (wallet: MeshWallet) =>
    new Quincena({ provider, network, wallet, deployment });

  async function findDeposit(certificate: string): Promise<Deposit> {
    const deposit = await as(client).deposits.find(certificate);
    if (deposit === null) throw new Error("The deposit is not on chain");
    return deposit;
  }

  /** Sign with the payer, submit, and wait until it is on chain. */
  async function send(built: BuiltTx, wallet: MeshWallet): Promise<void> {
    await built.sign();
    await built.submit();
    await waitForTx(provider, built.txHash, await addressOf(wallet));
  }

  /** Build a transaction without the checks of our own code. */
  async function buildRaw(parts: PartEntry[], payer: MeshWallet): Promise<BuiltTx> {
    return new TxBuilder({ network, provider }).build(parts, { payer });
  }

  /** The transaction must fail because a contract says no. */
  async function expectContractRejects(attempt: Promise<unknown>): Promise<void> {
    await expect(attempt).rejects.toMatchObject({ code: "EVALUATION_FAILED" });
  }

  async function createWallet(): Promise<MeshWallet> {
    const wallet = new MeshWallet({
      networkId: 0,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: MeshWallet.brew() as string[] },
    });
    await wallet.init();
    const address = await wallet.getChangeAddress();
    await provider.addressTopup(address, "10"); // collateral
    await provider.addressTopup(address, "5000");
    for (let tries = 0; tries < 60; tries++) {
      if ((await provider.fetchAddressUTxOs(address)).length >= 2) return wallet;
      await new Promise((resolve) => setTimeout(resolve, SECOND));
    }
    throw new Error("The devnet faucet did not send the funds");
  }

  async function setPaused(paused: boolean): Promise<void> {
    const proposal = await settings.proposePaused(paused);
    await send(proposal.built, admin);
    await waitUntil(provider, proposal.applyAfter);
    await send(await settings.apply(), admin);
  }

  beforeAll(async () => {
    provider = new YaciProvider(indexerUrl, adminUrl);
    admin = await createWallet();
    client = await createWallet();
    contractor = await createWallet();
    network = await resolveNetwork(
      {
        network: "preview",
        provider: { kind: "yaci", url: indexerUrl, adminUrl },
      },
      provider,
    );

    const input = { provider, wallet: admin, network, proposeTtlMs: 10 * SECOND };
    const launch = await launchSettings(input);
    await send(launch.built, admin);
    settings = new ProtocolSettings({ ...input, deployment: launch.deployment });
    deployment = {
      settings: launch.deployment,
      treasury: paymentKeyOf(await addressOf(admin)),
      feeBps: 100,
      claimWindow: CLAIM_WINDOW,
    };
  }, 120_000);

  it("locks the pay, mints a certificate and pays the fee", async () => {
    const startTime = (await as(client).now()) + START_DELAY;
    terms = {
      contractor: await addressOf(contractor),
      unit: LOVELACE,
      amount: PAY,
      startTime,
      endTime: startTime + PERIOD,
      recoveryTime: startTime + PERIOD + CLAIM_WINDOW,
    };

    const first = await as(client).deposit(terms);
    await send(first.built, client);
    claimed = first.certificate;
    const fee = first.built.outputs.find((each) => each.label === "fee");
    expect(fee?.address).toBe(as(client).treasuryAddress);
    expect(fee?.value.lovelace).toBe(FEE);

    const second = await as(client).deposit({ ...terms, amount: PAY / 2n });
    await send(second.built, client);
    abandoned = second.certificate;

    // The contractor checks the deposit before starting to work.
    const deposit = await findDeposit(claimed);
    expect(deposit.payment).toEqual({ policyId: "", assetName: "", total: PAY });
    expect(deposit.datum.beneficiary.hash).toBe(paymentKeyOf(terms.contractor));
    expect(quantityOf(deposit.utxo, LOVELACE)).toBe(PAY);
    expect(await as(contractor).deposits.list()).toHaveLength(2);
  }, 60_000);

  describe("the certificate policy rejects", () => {
    // Each test breaks one part of a transaction that works without the change.
    it("nothing in a correct deposit", async () => {
      const parts = await as(client).depositParts(await as(client).planDeposit(terms));
      await buildRaw(Object.values(parts), client);
    });

    it("a deposit that is one lovelace short", async () => {
      const plan = await as(client).planDeposit(terms);
      const parts = await as(client).depositParts(plan);
      const short = output({
        address: as(client).vestingAddress,
        value: { lovelace: PAY - 1n, [as(client).policyId + plan.certificate]: 1n },
        datum: { type: "inline", data: vestingDatumToData(plan.datum) },
      });
      await expectContractRejects(
        buildRaw(Object.values({ ...parts, deposit: short }), client),
      );
    });

    it("a deposit that does not pay the fee", async () => {
      const parts = await as(client).depositParts(await as(client).planDeposit(terms));
      await expectContractRejects(
        buildRaw(Object.values({ ...parts, fee: null }), client),
      );
    });

    it("a deposit for a period that already started", async () => {
      const now = await as(client).now();
      const late = { ...terms, startTime: now - SECOND };
      const parts = await as(client).depositParts(await as(client).planDeposit(late));
      const until = validity({ until: now + 60 * SECOND });
      await expectContractRejects(
        buildRaw(Object.values({ ...parts, validity: until }), client),
      );
    });
  });

  describe("during the period", () => {
    it("the contractor claims what was earned, more than once", async () => {
      const quincena = as(contractor);
      await waitUntil(provider, terms.startTime + PERIOD / 4);
      const before = await findDeposit(claimed);
      await send(await quincena.claim(before), contractor);

      const after = await findDeposit(claimed);
      const taken = PAY - quantityOf(after.utxo, LOVELACE);
      expect(taken).toBeGreaterThanOrEqual(PAY / 4n);
      expect(taken).toBeLessThan(PAY);

      await waitUntil(provider, (await quincena.now()) + 2 * SECOND);
      await send(await quincena.claim(after), contractor);
      const last = await findDeposit(claimed);
      expect(balanceOf(last, terms.startTime).claimed).toBeGreaterThan(taken);
    }, 120_000);

    it("nobody else can claim", async () => {
      const { utxo, datum } = await findDeposit(claimed);
      const now = await as(client).now();
      const parts = claimParts({ vestingUtxo: utxo, datum, validFrom: now });
      // Without this part the transaction does not ask for the contractor's
      // signature, so the contract has to notice it.
      const all = parts.flat() as PartEntry[];
      const unsigned = all.filter((part) => kindOf(part) !== "guard");
      expect(unsigned).toHaveLength(all.length - 1);
      await expectContractRejects(buildRaw(unsigned, client));
    });

    it("the contractor cannot take more than what was earned", async () => {
      const { utxo, datum } = await findDeposit(claimed);
      const now = await as(contractor).now();
      // A datum that says the period is almost over.
      const faster = {
        ...datum,
        endTime: now + SECOND,
        recoveryTime: now + 2 * SECOND,
      };
      const parts = claimParts({ vestingUtxo: utxo, datum: faster, validFrom: now })
        .flat()
        .map((part) =>
          kindOf(part) === "output"
            ? output({
                address: utxo.output.address,
                value: { lovelace: 5_000_000n },
                datum: { type: "inline", data: vestingDatumToData(datum) },
              })
            : part,
        );
      await expectContractRejects(buildRaw(parts, contractor));
    });

    it("the client cannot take the money back", async () => {
      const { utxo, datum } = await findDeposit(claimed);
      const now = await as(client).now();
      // A datum that says the recovery date has passed.
      const old = { ...datum, startTime: 0, endTime: 1, recoveryTime: 2 };
      await expectContractRejects(
        buildRaw(
          cancelParts({ vestingUtxo: utxo, datum: old, validFrom: now }),
          client,
        ),
      );
    });
  });

  it("after the end, the contractor gets everything and keeps the certificate", async () => {
    const quincena = as(contractor);
    await waitUntil(provider, terms.endTime);
    await send(await quincena.claim(await findDeposit(claimed)), contractor);

    expect(await quincena.deposits.find(claimed)).toBeNull();
    const unit = quincena.policyId + claimed;
    const utxos = await provider.fetchAddressUTxOs(await addressOf(contractor), unit);
    expect(utxos).toHaveLength(1);
  }, 120_000);

  it("after the recovery date, the client gets what was not claimed", async () => {
    const quincena = as(client);
    const deposit = await findDeposit(abandoned);
    await waitUntil(provider, terms.recoveryTime + SECOND);
    await send(await quincena.recover(deposit), client);
    expect(await quincena.deposits.list()).toHaveLength(0);
  }, 60_000);

  it("a pause stops new deposits, but not claims", async () => {
    const quincena = as(client);
    const startTime = (await quincena.now()) + 25 * SECOND;
    const next = {
      ...terms,
      startTime,
      endTime: startTime + 120 * SECOND,
      recoveryTime: startTime + 120 * SECOND + CLAIM_WINDOW,
    };
    const { built, certificate } = await quincena.deposit(next);
    await send(built, client);

    await setPaused(true);
    const late = { ...next, startTime: (await quincena.now()) + 60 * SECOND };
    await expect(quincena.deposit(late)).rejects.toThrow(/paused/);
    const parts = await quincena.depositParts(await quincena.planDeposit(late));
    await expectContractRejects(buildRaw(Object.values(parts), client));

    await waitUntil(provider, startTime + 5 * SECOND);
    const deposit = await findDeposit(certificate);
    await send(await as(contractor).claim(deposit), contractor);
    const after = await findDeposit(certificate);
    expect(quantityOf(after.utxo, LOVELACE)).toBeLessThan(PAY);
  }, 120_000);
});
