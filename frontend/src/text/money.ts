import { type Deposit, formatAda, LOVELACE, unitOf } from "quincena-off-chain";

const ADA_DECIMALS = 6;

/** Lovelace as ada, rounded down: `1500500000n` is "1,500.5". */
export function adaText(lovelace: bigint, decimals = 2): string {
  const step = 10n ** BigInt(ADA_DECIMALS - decimals);
  const rounded = lovelace - (lovelace % step);
  return Number(formatAda(rounded)).toLocaleString("en-US", {
    maximumFractionDigits: decimals,
  });
}

/** The same, always with the same decimals, for an amount that grows. */
export function liveAdaText(lovelace: bigint, decimals: number): string {
  const step = 10n ** BigInt(ADA_DECIMALS - decimals);
  const rounded = lovelace - (lovelace % step);
  return Number(formatAda(rounded)).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
  });
}

export function paysAda({ payment }: Deposit): boolean {
  return unitOf(payment) === LOVELACE;
}

/** An amount of what a deposit pays. It can be a token that is not ada. */
export function payText(deposit: Deposit, quantity: bigint): string {
  if (paysAda(deposit)) return `${adaText(quantity)} ada`;
  return `${quantity.toLocaleString("en-US")} tokens`;
}

/** `part / total`, from 0 to 1. */
export function fractionOf(part: bigint, total: bigint): number {
  return total === 0n ? 0 : Number(part) / Number(total);
}
