import type { UTxO } from "@meshsdk/core";
import type { VestedAsset } from "@contracts-library/meshjs";

// Amounts are always `bigint`, in the smallest unit of the asset. A `number`
// loses precision above 2^53, and money must not.

/** The unit of ada in a Cardano value. */
export const LOVELACE = "lovelace";

const POLICY_ID_LENGTH = 56;
const ADA_DECIMALS = 6;

/** The unit (policy id + hex name) of an asset in the vesting datum. */
export function unitOf(asset: VestedAsset): string {
  return asset.policyId === "" ? LOVELACE : asset.policyId + asset.assetName;
}

/** The inverse of `unitOf`. */
export function assetOf(unit: string, total: bigint): VestedAsset {
  if (unit === LOVELACE) return { policyId: "", assetName: "", total };
  return {
    policyId: unit.slice(0, POLICY_ID_LENGTH),
    assetName: unit.slice(POLICY_ID_LENGTH),
    total,
  };
}

/** How much of `unit` a UTxO holds. */
export function quantityOf(utxo: UTxO, unit: string): bigint {
  return utxo.output.amount
    .filter((asset) => asset.unit === unit)
    .reduce((sum, asset) => sum + BigInt(asset.quantity), 0n);
}

/** Lovelace as ada, for people: `1500000n` is "1.5". */
export function formatAda(lovelace: bigint): string {
  const digits = lovelace.toString().padStart(ADA_DECIMALS + 1, "0");
  const whole = digits.slice(0, -ADA_DECIMALS);
  const fraction = digits.slice(-ADA_DECIMALS).replace(/0+$/, "");
  return fraction === "" ? whole : `${whole}.${fraction}`;
}

/** The inverse of `formatAda`. Throws if the text is not an amount of ada. */
export function parseAda(text: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(text);
  if (match === null) throw new Error(`"${text}" is not an amount of ada`);
  const [, whole = "", fraction = ""] = match;
  return BigInt(whole + fraction.padEnd(ADA_DECIMALS, "0"));
}
