import {
  type BuiltTx,
  mConStr0,
  minCoin,
  mint,
  networkConfig,
  type NetworkInput,
  output,
  type PartEntry,
  referenceInput,
  TxBuilder,
  type TxWallet,
  validity,
} from "@meshsdk/core";
import {
  cancelParts,
  claimParts,
  lockParts,
  sortVestingBundle,
  type VestedAsset,
  type VestingDatum,
  vestingDatumToData,
  vestingScriptAddress,
} from "@contracts-library/meshjs";

import { addressOfKey, paymentKeyOf } from "./address.js";
import { assetOf, LOVELACE, unitOf } from "./assets.js";
import {
  certificateName,
  type CertificatePolicy,
  certificatePolicy,
  type Deployment,
  feeFor,
} from "./certificate.js";
import { type ChainAccess, chainTime } from "./chain.js";
import { balanceOf, type Deposit } from "./deposit.js";
import { DepositReader } from "./deposit-reader.js";
import { decodeSettings, fetchSettingsUtxo, settingsRefFor } from "./settings.js";
import { type DepositTerms, TermsError, termsProblems } from "./terms.js";

/**
 * How long a deposit transaction can wait to be sent. The network refuses a
 * script transaction that expires too far in the future.
 */
const DEPOSIT_TTL_MS = 600_000;

export type QuincenaInput = {
  /** Reads the chain and submits. Give the wallet the same provider object. */
  provider: ChainAccess;
  /** "preview", "preprod", "mainnet", or a devnet's `customNetwork(...)`. */
  network: NetworkInput;
  /** The wallet that pays and signs. */
  wallet: TxWallet;
  deployment: Deployment;
};

/** A deposit that is not on chain yet. */
export type DepositPlan = {
  datum: VestingDatum;
  payment: VestedAsset;
  certificate: string;
  /** The least lovelace that the deposit can hold. */
  minLovelace: bigint;
};

/** The parts of a deposit transaction. */
export type DepositParts = Record<
  "deposit" | "fee" | "certificate" | "settings" | "validity",
  PartEntry
>;

/**
 * Builds the transactions of a Quincena deployment. Each method returns a
 * built, UNSIGNED transaction: `await built.sign()`, then
 * `await built.submit()`.
 *
 * The rules of the protocol are in the contracts. The checks here only give a
 * clear error before paying for a transaction that would fail.
 */
export class Quincena {
  /** The deposits of this deployment. */
  readonly deposits: DepositReader;
  readonly policyId: string;
  readonly vestingAddress: string;
  readonly treasuryAddress: string;
  private readonly input: QuincenaInput;
  private readonly networkId: 0 | 1;
  private readonly policy: CertificatePolicy;
  private readonly builder: TxBuilder;

  constructor(input: QuincenaInput) {
    const { provider, network, deployment } = input;
    this.input = input;
    this.networkId = networkConfig(network).networkId === 1 ? 1 : 0;
    this.policy = certificatePolicy(deployment);
    this.policyId = this.policy.policyId;
    this.vestingAddress = vestingScriptAddress(this.networkId);
    this.treasuryAddress = addressOfKey(deployment.treasury, this.networkId);
    this.builder = new TxBuilder({ network, provider });
    this.deposits = new DepositReader(provider, {
      policyId: this.policyId,
      networkId: this.networkId,
    });
  }

  /** The chain's clock (POSIX ms). */
  now(): Promise<number> {
    return chainTime(this.input.provider);
  }

  /** The address of the wallet. */
  async walletAddress(): Promise<string> {
    return (await this.builder.readPayer(this.input.wallet)).changeAddress;
  }

  /** Whether new deposits are paused. Claims and recoveries never are. */
  async isPaused(): Promise<boolean> {
    const { datumCbor } = await this.fetchSettings();
    return decodeSettings(datumCbor).state.paused;
  }

  /** Client: lock the pay of a period and mint its certificate. */
  async deposit(terms: DepositTerms): Promise<{ built: BuiltTx; certificate: string }> {
    if (await this.isPaused()) {
      throw new Error("New deposits are paused. The money already locked is safe.");
    }
    const plan = await this.planDeposit(terms);
    const problems = termsProblems(terms, {
      now: await this.now(),
      claimWindow: this.input.deployment.claimWindow,
      minLovelace: plan.minLovelace,
    });
    if (problems.length > 0) throw new TermsError(problems);

    const parts = await this.depositParts(plan);
    const built = await this.build(Object.values(parts));
    return { built, certificate: plan.certificate };
  }

  /** Contractor: claim what was earned so far. */
  async claim(deposit: Deposit): Promise<BuiltTx> {
    const now = await this.now();
    if (balanceOf(deposit, now).claimable === 0n) {
      throw new Error("There is nothing to claim yet.");
    }
    return this.build(
      claimParts({
        vestingUtxo: deposit.utxo,
        datum: deposit.datum,
        validFrom: now,
        minUtxoLovelace: await this.minLovelace(deposit.datum),
      }),
    );
  }

  /** Client: take back what was not claimed, after the recovery date. */
  async recover(deposit: Deposit): Promise<BuiltTx> {
    const now = await this.now();
    if (now < deposit.datum.recoveryTime) {
      const date = new Date(deposit.datum.recoveryTime).toISOString();
      throw new Error(`The money can be recovered after ${date}.`);
    }
    return this.build(
      cancelParts({
        vestingUtxo: deposit.utxo,
        datum: deposit.datum,
        validFrom: now,
      }),
    );
  }

  /** Work out the datum and the certificate of a deposit made by this wallet. */
  async planDeposit(terms: DepositTerms): Promise<DepositPlan> {
    const payment = assetOf(terms.unit, terms.amount);
    const agreed: VestingDatum = {
      beneficiary: { kind: "key", hash: paymentKeyOf(terms.contractor) },
      locker: { kind: "key", hash: paymentKeyOf(await this.walletAddress()) },
      vesting: [payment],
      startTime: terms.startTime,
      endTime: terms.endTime,
      recoveryTime: terms.recoveryTime,
    };
    const certificate = certificateName(agreed, payment);
    const datum: VestingDatum = {
      ...agreed,
      vesting: sortVestingBundle([
        payment,
        { policyId: this.policyId, assetName: certificate, total: 1n },
      ]),
    };
    const minLovelace = await this.minLovelace(datum);
    return { datum, payment, certificate, minLovelace };
  }

  /**
   * The parts of a deposit transaction, with no checks: the contract does them.
   * The tests use it to attack the contract.
   */
  async depositParts(plan: DepositPlan): Promise<DepositParts> {
    const now = await this.now();
    const settings = await this.fetchSettings();
    return {
      deposit: lockParts({
        datum: plan.datum,
        networkId: this.networkId,
        minUtxoLovelace: plan.minLovelace,
      }),
      fee: await this.feePart(plan),
      certificate: mint.plutus({
        script: this.policy,
        redeemer: { data: mConStr0([]) }, // Certify
        assets: { [plan.certificate]: 1n },
      }),
      settings: referenceInput({ utxo: settings.utxo, label: "settings" }),
      validity: validity({
        until: Math.min(plan.datum.startTime, now + DEPOSIT_TTL_MS),
      }),
    };
  }

  private build(parts: PartEntry[]): Promise<BuiltTx> {
    return this.builder.build(parts, { payer: this.input.wallet });
  }

  /** The output that pays the fee. The certificate name says which deposit. */
  private async feePart({ payment, certificate }: DepositPlan): Promise<PartEntry> {
    const part = (value: Record<string, bigint>) =>
      output({
        address: this.treasuryAddress,
        value,
        datum: { type: "inline", data: certificate },
        label: "fee",
      });
    const unit = unitOf(payment);
    const fee = feeFor(payment.total, this.input.deployment.feeBps);
    if (unit !== LOVELACE) return part({ [unit]: fee });

    // A very small fee in ada is raised to what a UTxO needs to exist.
    const { params } = await this.builder.chain();
    const minFee = minCoin(part({}), params);
    return part({ lovelace: fee > minFee ? fee : minFee });
  }

  /** The least lovelace that the UTxO of a deposit can hold. */
  private async minLovelace(datum: VestingDatum): Promise<bigint> {
    const { params } = await this.builder.chain();
    const tokens = datum.vesting.filter((asset) => unitOf(asset) !== LOVELACE);
    const part = output({
      address: this.vestingAddress,
      value: Object.fromEntries(tokens.map((asset) => [unitOf(asset), asset.total])),
      datum: { type: "inline", data: vestingDatumToData(datum) },
    });
    return minCoin(part, params);
  }

  private fetchSettings(): ReturnType<typeof fetchSettingsUtxo> {
    const { provider, deployment } = this.input;
    const settings = settingsRefFor(deployment.settings, this.networkId);
    return fetchSettingsUtxo(provider, settings);
  }
}
