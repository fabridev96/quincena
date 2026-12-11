import { deserializeAddress, pubKeyAddress, serializeAddressObj } from "@meshsdk/core";

/** The payment key hash of a wallet address (bech32). */
export function paymentKeyOf(address: string): string {
  let pubKeyHash: string | undefined;
  try {
    ({ pubKeyHash } = deserializeAddress(address));
  } catch (cause) {
    throw new Error("This is not a Cardano address", { cause });
  }
  if (!pubKeyHash) throw new Error("The address does not belong to a wallet");
  return pubKeyHash;
}

/** An address that a payment key hash can spend from. It has no stake key. */
export function addressOfKey(keyHash: string, networkId: 0 | 1): string {
  return serializeAddressObj(pubKeyAddress(keyHash), networkId);
}

const HEADER_LENGTH = 2;
const KEY_HASH_LENGTH = 56;
const SCRIPT_BIT = 0x10;

/**
 * The payment key hash of an address in hex, as browser wallets give it, or
 * null if it has none. CIP-19 describes the header.
 */
export function paymentKeyOfHex(address: string): string | null {
  if (!/^[0-9a-f]{58,}$/i.test(address)) return null;
  const header = Number.parseInt(address.slice(0, HEADER_LENGTH), 16);
  const isPayment = header >> 4 <= 7;
  if (!isPayment || (header & SCRIPT_BIT) !== 0) return null;
  return address.slice(HEADER_LENGTH, HEADER_LENGTH + KEY_HASH_LENGTH);
}
