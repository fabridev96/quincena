import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";

// Configuration, from environment variables and dotenv files.

const NETWORK_IDS = { preview: 0, preprod: 0, mainnet: 1 } as const;
const DEFAULT_NETWORK = "preview";

export type Network = keyof typeof NETWORK_IDS;

/**
 * How this project reaches the chain:
 *
 * - "yaci": a local devnet, when INDEXER_URL is set. It needs no API key, and
 *   its faucet (YACI_ADMIN_URL) can fund wallets.
 * - "blockfrost": Demeter's Blockfrost-compatible API, with DEMETER_API_KEY.
 *
 * The devnet writes its variables to the shared ../.env while it runs.
 */
export type ProviderConfig =
  | { kind: "yaci"; url: string; adminUrl?: string | undefined }
  | { kind: "blockfrost"; url: string };

export type QuincenaEnv = {
  network: Network;
  networkId: 0 | 1;
  provider: ProviderConfig;
  mnemonic: string[];
};

export type EnvResult =
  { ok: true; env: QuincenaEnv } | { ok: false; missing: string[] };

const read = (name: string): string => (process.env[name] ?? "").trim();

function readNetwork(): Network | null {
  const name = read("CARDANO_NETWORK") || DEFAULT_NETWORK;
  return Object.hasOwn(NETWORK_IDS, name) ? (name as Network) : null;
}

function readProvider(network: Network): ProviderConfig | null {
  const url = read("INDEXER_URL");
  if (url) return { kind: "yaci", url, adminUrl: read("YACI_ADMIN_URL") || undefined };

  // Demeter takes the key in the host name.
  const key = read("DEMETER_API_KEY");
  if (!key) return null;
  const host = `${key}.cardano-${network}.blockfrost-m1.demeter.run`;
  return { kind: "blockfrost", url: `https://${host}/api/v0` };
}

/**
 * Load the configuration. The files are the shared ../.env, and .env.local for
 * secrets, which git ignores. Variables that are already set win over them.
 */
export function loadEnv(envFiles = ["../.env", ".env.local", ".env"]): EnvResult {
  loadDotenv({ path: envFiles.filter((path) => existsSync(path)), override: false });

  const network = readNetwork();
  const provider = readProvider(network ?? DEFAULT_NETWORK);
  const mnemonic = read("MNEMONIC").split(/\s+/).filter(Boolean);

  if (network !== null && provider !== null && mnemonic.length > 0) {
    const networkId = NETWORK_IDS[network];
    return { ok: true, env: { network, networkId, provider, mnemonic } };
  }
  const missing = [
    network === null && "CARDANO_NETWORK (preview, preprod or mainnet)",
    provider === null && "DEMETER_API_KEY (or start a local devnet)",
    mnemonic.length === 0 && "MNEMONIC",
  ];
  return { ok: false, missing: missing.filter((name) => name !== false) };
}
