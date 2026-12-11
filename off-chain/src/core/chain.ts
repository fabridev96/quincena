import type { IFetcher, ISubmitter } from "@meshsdk/core";

/**
 * Where we read the chain and send transactions. Every Mesh provider is both.
 * Give a MeshWallet the same provider object: its UTxO reads are cached for
 * 10 s, and a submit clears that cache.
 */
export type ChainAccess = IFetcher & ISubmitter;

/**
 * The chain's "now": the latest block's time (POSIX ms). Validity ranges built
 * from it never start ahead of the slot the node checks them against, as the
 * local clock can while the next block is pending.
 */
export async function chainTime(fetcher: IFetcher): Promise<number> {
  const block = (await fetcher.get("blocks/latest")) as { time: number | string };
  return Number(block.time) * 1000;
}

/** Whether an error of a provider means that the thing does not exist. */
export function isNotFound(error: unknown): boolean {
  // Mesh throws the answer of the API, as JSON text.
  return typeof error === "string" && /"status(_code)?":\s*404/.test(error);
}

/** Whether a transaction exists on this network. */
export async function transactionExists(
  fetcher: IFetcher,
  txHash: string,
): Promise<boolean> {
  try {
    return (await fetcher.fetchUTxOs(txHash)).length > 0;
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
}

const POLL_MS = 2_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether the outputs of a transaction can be read, also from `address`. */
async function isOnChain(
  fetcher: IFetcher,
  txHash: string,
  address?: string,
): Promise<boolean> {
  try {
    const outputs = await fetcher.fetchUTxOs(txHash);
    if (outputs.length === 0) return false;
    if (address === undefined) return true;
    const utxos = await fetcher.fetchAddressUTxOs(address);
    return utxos.some((utxo) => utxo.input.txHash === txHash);
  } catch {
    return false; // Indexers answer 404 for a transaction they do not know yet.
  }
}

/**
 * Wait until a submitted transaction is on chain. With `address`, also wait
 * until that address lists its outputs: a public indexer can serve a
 * transaction before its address index catches up, and the next command would
 * see a stale wallet.
 */
export async function waitForTx(
  fetcher: IFetcher,
  txHash: string,
  address?: string,
  timeoutMs = 180_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await isOnChain(fetcher, txHash, address))) {
    if (Date.now() > deadline) throw new Error(`Transaction ${txHash} is not on chain`);
    await wait(POLL_MS);
  }
}

/**
 * Wait until the chain (its latest block) reaches `time` (POSIX ms), so a
 * validity range starting there is accepted.
 */
export async function waitUntil(
  fetcher: IFetcher,
  time: number,
  timeoutMs = 600_000,
): Promise<void> {
  const ms = time - Date.now();
  if (ms > 0) await wait(ms);
  const deadline = Date.now() + timeoutMs;
  while ((await chainTime(fetcher)) < time) {
    if (Date.now() > deadline) throw new Error("The chain did not advance in time");
    await wait(POLL_MS);
  }
}
