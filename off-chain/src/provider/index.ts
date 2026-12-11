import { BlockfrostProvider, YaciProvider } from "@meshsdk/core";

// How we reach the chain, from Node.js or from a browser.

export const NETWORK_IDS = { preview: 0, preprod: 0, mainnet: 1 } as const;

export type Network = keyof typeof NETWORK_IDS;

export function isNetwork(name: string): name is Network {
  return Object.hasOwn(NETWORK_IDS, name);
}

/**
 * - "yaci": a local devnet. It needs no API key, and its faucet (`adminUrl`)
 *   can fund wallets.
 * - "blockfrost": any API compatible with Blockfrost. `urlOrKey` is its URL, or
 *   a Blockfrost project id.
 */
export type ProviderConfig =
  | { kind: "yaci"; url: string; adminUrl?: string | undefined }
  | { kind: "blockfrost"; urlOrKey: string };

export type ChainProvider = BlockfrostProvider | YaciProvider;

/** Demeter's API for a public network. It takes the key in the host name. */
export function demeter(network: Network, apiKey: string): ProviderConfig {
  const host = `${apiKey}.cardano-${network}.blockfrost-m1.demeter.run`;
  return { kind: "blockfrost", urlOrKey: `https://${host}/api/v0` };
}

export function createProvider(config: ProviderConfig): ChainProvider {
  if (config.kind === "blockfrost") return new BlockfrostProvider(config.urlOrKey);
  return config.adminUrl
    ? new YaciProvider(config.url, config.adminUrl)
    : new YaciProvider(config.url);
}
