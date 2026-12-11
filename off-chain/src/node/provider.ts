import {
  BlockfrostProvider,
  customNetwork,
  type NetworkInput,
  YaciProvider,
} from "@meshsdk/core";

import { chainTime } from "../core/chain.js";
import type { ProviderConfig, QuincenaEnv } from "./env.js";

// How we reach the chain, and how we wait for it.

export type ChainProvider = BlockfrostProvider | YaciProvider;

/** Construct the chain provider described by the resolved environment. */
export function createProvider(config: ProviderConfig): ChainProvider {
  if (config.kind === "yaci") {
    // Two-arg form wires up the faucet/topup admin API when available.
    return config.adminUrl
      ? new YaciProvider(config.url, config.adminUrl)
      : new YaciProvider(config.url);
  }
  // A URL (not a project id) selects Mesh's custom-endpoint mode.
  return new BlockfrostProvider(config.url);
}

/** The part of a devnet's genesis that we use. Some indexers do not serve it. */
type Genesis = { slot_length?: number; epoch_length?: number; network_magic?: number };

async function fetchGenesis(provider: ChainProvider): Promise<Genesis> {
  try {
    return ((await provider.get("genesis")) ?? {}) as Genesis;
  } catch {
    return {};
  }
}

/** A devnet restarts with a new genesis, so its slot clock is worked out here. */
async function devnetNetwork(provider: ChainProvider): Promise<NetworkInput> {
  const genesis = await fetchGenesis(provider);
  const slotLengthMs = (genesis.slot_length ?? 1) * 1000;

  // One block for both values: the next one would have another slot.
  const block = (await provider.get("blocks/latest")) as {
    slot?: number;
    time?: number;
  };
  const { slot, time } = block;
  if (slot === undefined || time === undefined) {
    throw new Error("The devnet returned no latest block to derive its slot timing");
  }
  return customNetwork({
    name: "devnet",
    magic: genesis.network_magic,
    systemStart: time * 1000 - slot * slotLengthMs,
    slotLengthMs,
    epochLength: genesis.epoch_length ?? 432_000,
  });
}

/** The network to build for: a public one by its name, or a local devnet. */
export async function resolveNetwork(
  env: Pick<QuincenaEnv, "network" | "provider">,
  provider: ChainProvider,
): Promise<NetworkInput> {
  return env.provider.kind === "yaci" ? devnetNetwork(provider) : env.network;
}

const POLL_MS = 2_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether the outputs of a transaction can be read, also from `address`. */
async function isOnChain(
  provider: ChainProvider,
  txHash: string,
  address?: string,
): Promise<boolean> {
  try {
    const outputs = await provider.fetchUTxOs(txHash);
    if (outputs.length === 0) return false;
    if (address === undefined) return true;
    const utxos = await provider.fetchAddressUTxOs(address);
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
  provider: ChainProvider,
  txHash: string,
  address?: string,
  timeoutMs = 180_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await isOnChain(provider, txHash, address))) {
    if (Date.now() > deadline) throw new Error(`Transaction ${txHash} is not on chain`);
    await wait(POLL_MS);
  }
}

/**
 * Wait until the chain (its latest block) reaches `time` (POSIX ms), so a
 * validity range starting there is accepted.
 */
export async function waitUntil(
  provider: ChainProvider,
  time: number,
  timeoutMs = 600_000,
): Promise<void> {
  const ms = time - Date.now();
  if (ms > 0) await wait(ms);
  const deadline = Date.now() + timeoutMs;
  while ((await chainTime(provider)) < time) {
    if (Date.now() > deadline) throw new Error("The chain did not advance in time");
    await wait(POLL_MS);
  }
}

/**
 * On a local Yaci devnet, fund an address from the built-in faucet so a fresh
 * wallet has something to spend. No-op on Demeter (use a pre-funded wallet
 * there). Requires YACI_ADMIN_URL to have been published to ../.env by the
 * devnet's `just dev`.
 *
 * `ada` is the amount in **ADA** (Yaci's topup unit), not lovelace.
 */
export async function topupOnDevnet(
  provider: ChainProvider,
  address: string,
  ada: string,
): Promise<boolean> {
  if (provider instanceof YaciProvider) {
    await provider.addressTopup(address, ada);
    return true;
  }
  return false;
}
