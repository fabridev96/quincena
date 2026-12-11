import type { IFetcher, UTxO } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { CERTIFICATE, depositUtxo, PAY, POLICY } from "../testing/fixtures.js";
import { type DepositHistory, HistoryReader } from "./history.js";

/** The hashes of the two redeemers of the vesting contract. */
const CLAIM = "923918e403bf43c34b4ef6b48eb2ee04babed17320d8d1b9ff9ad086e86f44ec";
const CANCEL = "8392f0c940435c06888f9bdb8c74a95dc69f156367d6a089cf008ae05caae01e";

/** A transaction of the deposit, and what it leaves there (null: nothing). */
type Step = { left: bigint | null; redeemer?: string };

const change: UTxO = {
  input: { txHash: "00".repeat(32), outputIndex: 1 },
  output: { address: "a wallet", amount: [] },
};

function outputsOf({ left }: Step): UTxO[] {
  return left === null ? [change] : [change, depositUtxo({ lovelace: left })];
}

function stepAt(steps: Step[], hash: string): Step {
  const step = steps[Number(hash)];
  if (step === undefined) throw new Error("No such transaction");
  return step;
}

/** Read the history of a certificate that moved in these transactions. */
async function historyOf(steps: Step[]): Promise<DepositHistory | null> {
  const fetcher: Pick<IFetcher, "fetchUTxOs" | "get"> = {
    fetchUTxOs: (txHash) => Promise.resolve(outputsOf(stepAt(steps, txHash))),
    get: (url) => {
      const [, hash] = /^txs\/(\d+)\/redeemers$/.exec(url) ?? [];
      if (hash !== undefined) {
        const { redeemer = CLAIM } = stepAt(steps, hash);
        return Promise.resolve([{ redeemer_data_hash: redeemer }]);
      }
      const all = steps.map((_, index) => ({ tx_hash: `${index}`, block_time: index }));
      return Promise.resolve(url.includes("page=1") ? all : []);
    },
  };
  const reader = new HistoryReader(fetcher as IFetcher, {
    policyId: POLICY,
    networkId: 0,
  });
  return reader.read(CERTIFICATE);
}

const LOCKED: Step = { left: PAY.total };

describe("the history of a deposit", () => {
  it("starts with no payments", async () => {
    const history = await historyOf([LOCKED]);
    expect(history?.deposit.certificate).toBe(CERTIFICATE);
    expect(history).toMatchObject({ lockedAt: 0, payments: [], isClosed: false });
  });

  it("has a payment for each claim", async () => {
    const history = await historyOf([LOCKED, { left: 700n }, { left: null }]);
    expect(history?.isClosed).toBe(true);
    expect(history?.payments).toEqual([
      { txHash: "1", time: 1_000, quantity: PAY.total - 700n, to: "contractor" },
      { txHash: "2", time: 2_000, quantity: 700n, to: "contractor" },
    ]);
  });

  it("says what the client recovered", async () => {
    const recovery = { left: null, redeemer: CANCEL };
    const history = await historyOf([LOCKED, { left: 700n }, recovery]);
    expect(history?.payments.map(({ to }) => to)).toEqual(["contractor", "client"]);
  });

  it("ends when the deposit closes, whatever happens to the certificate", async () => {
    const history = await historyOf([LOCKED, { left: null }, LOCKED, { left: null }]);
    expect(history?.payments).toHaveLength(1);
  });

  it("never pays more than the deposit, even if somebody adds money", async () => {
    const more = { left: PAY.total * 5n };
    const history = await historyOf([LOCKED, { left: 700n }, more, { left: null }]);
    const paid = history?.payments.reduce((sum, { quantity }) => sum + quantity, 0n);
    expect(paid).toBe(PAY.total);
  });

  it("does not exist without a deposit", async () => {
    expect(await historyOf([])).toBeNull();
    expect(await historyOf([{ left: null }])).toBeNull();
  });
});

describe("a certificate that the network does not know", () => {
  const readerThatThrows = (error: unknown) =>
    new HistoryReader(
      // Mesh throws text, not errors.
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      { get: () => Promise.reject(error) } as unknown as IFetcher,
      { policyId: POLICY, networkId: 0 },
    );

  it("has no history", async () => {
    const missing = readerThatThrows('{"data":{},"status":404}');
    expect(await missing.read(CERTIFICATE)).toBeNull();
  });

  it("is not the same as a network that does not answer", async () => {
    const broken = readerThatThrows('{"data":{},"status":500}');
    await expect(broken.read(CERTIFICATE)).rejects.toContain("500");
  });
});
