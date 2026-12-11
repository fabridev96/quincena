import { deserializeAddress } from "@meshsdk/core";

/** The payment key hash of a wallet address. */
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
