import {
  addressOfKey,
  type ChainProvider,
  type Cip30WalletApi,
  paymentKeyOfHex,
  transactionExists,
} from "quincena-off-chain";

import { NETWORK, NETWORK_ID } from "../chain/config";

// The wallets of the browser, through the CIP-30 standard.

type WalletApi = Cip30WalletApi & {
  getUsedAddresses: () => Promise<string[]>;
  getUnusedAddresses: () => Promise<string[]>;
};

/** A wallet extension, as CIP-30 says that it adds itself to the page. */
export type WalletExtension = { name: string; enable: () => Promise<WalletApi> };

export type ConnectedWallet = {
  name: string;
  api: Cip30WalletApi;
  /** One address, to receive money. Null if it belongs to a contract. */
  address: string | null;
  /** The payment key hashes of its addresses. */
  keys: ReadonlySet<string>;
};

function isExtension(value: unknown): value is WalletExtension {
  if (typeof value !== "object" || value === null) return false;
  return (
    "name" in value &&
    typeof value.name === "string" &&
    "enable" in value &&
    typeof value.enable === "function"
  );
}

export function installedWallets(): WalletExtension[] {
  const { cardano } = globalThis as { cardano?: Record<string, unknown> };
  return Object.values(cardano ?? {}).filter(isExtension);
}

/** The start of a UTxO in CBOR: the transaction that made it. */
const UTXO = /^82825820([0-9a-f]{64})/;

/**
 * CIP-30 only tells a test network from mainnet, and there are two test
 * networks. If ours does not know the money of the wallet, it is on the other.
 */
async function isOnNetwork(api: WalletApi, provider: ChainProvider): Promise<boolean> {
  if ((await api.getNetworkId()) !== NETWORK_ID) return false;
  const [first = ""] = (await api.getUtxos()) ?? [];
  const txHash = UTXO.exec(first)?.[1];
  if (txHash === undefined) return true;
  // This is only a hint, so it does not stop the user when we cannot ask.
  return transactionExists(provider, txHash).catch(() => true);
}

export async function connectTo(
  extension: WalletExtension,
  provider: ChainProvider,
): Promise<ConnectedWallet> {
  const api = await extension.enable();
  if (!(await isOnNetwork(api, provider))) {
    throw new Error(
      `This wallet is on another network. Change it to ${NETWORK}, and try again.`,
    );
  }
  const change = await api.getChangeAddress();
  const addresses = [
    change,
    ...(await api.getUsedAddresses()),
    ...(await api.getUnusedAddresses()),
  ];
  const keys = addresses.map(paymentKeyOfHex).filter((key) => key !== null);
  const ownKey = paymentKeyOfHex(change);
  return {
    name: extension.name,
    api,
    address: ownKey && addressOfKey(ownKey, NETWORK_ID),
    keys: new Set(keys),
  };
}
