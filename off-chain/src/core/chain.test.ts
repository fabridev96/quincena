import type { IFetcher, UTxO } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { transactionExists } from "./chain.js";

const TX = "ab".repeat(32);
const OUTPUT = { input: { txHash: TX, outputIndex: 0 } } as UTxO;

/** Whether the transaction exists, with a provider that answers like this. */
function ask(answer: () => Promise<UTxO[]>): Promise<boolean> {
  const fetcher: Pick<IFetcher, "fetchUTxOs"> = { fetchUTxOs: answer };
  return transactionExists(fetcher as IFetcher, TX);
}

/** Mesh throws the answer of the API, as JSON text. */
// eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
const reject = (answer: object) => () => Promise.reject(JSON.stringify(answer));

describe("whether a transaction exists", () => {
  it("does, if it has outputs", async () => {
    expect(await ask(() => Promise.resolve([OUTPUT]))).toBe(true);
  });

  it("does not, if the network does not know it", async () => {
    expect(await ask(reject({ status: 404 }))).toBe(false);
    expect(await ask(() => Promise.resolve([]))).toBe(false);
  });

  it("is not known, if the network does not answer", async () => {
    await expect(ask(reject({ status: 500 }))).rejects.toContain("500");
  });
});
