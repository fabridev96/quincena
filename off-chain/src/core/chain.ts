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
