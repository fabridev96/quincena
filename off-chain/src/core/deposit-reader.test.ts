import type { IFetcher, UTxO } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { DepositReader } from "./deposit-reader.js";

const SCOPE = { policyId: "ab".repeat(28), networkId: 0 } as const;
const CERTIFICATE = "cd".repeat(32);

/** A chain with no valid deposits. */
function readerOf(utxos: UTxO[], isOnline = true): DepositReader {
  const fetcher: Pick<IFetcher, "fetchAddressUTxOs" | "get"> = {
    fetchAddressUTxOs: () => Promise.resolve(utxos),
    get: () =>
      isOnline ? Promise.resolve({ time: 1 }) : Promise.reject(new Error("offline")),
  };
  return new DepositReader(fetcher as IFetcher, SCOPE);
}

const FAKE: UTxO = {
  input: { txHash: "00".repeat(32), outputIndex: 0 },
  output: { address: "somewhere else", amount: [] },
};

describe("looking for a deposit", () => {
  it("finds nothing if it does not exist", async () => {
    expect(await readerOf([]).find(CERTIFICATE)).toBeNull();
  });

  it("ignores what is not a valid deposit", async () => {
    expect(await readerOf([FAKE]).find(CERTIFICATE)).toBeNull();
    expect(await readerOf([FAKE]).list()).toEqual([]);
  });

  it("does not say that it is missing if the chain cannot be read", async () => {
    await expect(readerOf([], false).find(CERTIFICATE)).rejects.toThrow("offline");
  });
});
