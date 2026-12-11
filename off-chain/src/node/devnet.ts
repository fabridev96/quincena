import { customNetwork, type NetworkInput, YaciProvider } from "@meshsdk/core";

import type { ChainProvider } from "../provider/index.js";
import type { QuincenaEnv } from "./env.js";

// A local devnet (Yaci DevKit): its clock and its faucet.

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
