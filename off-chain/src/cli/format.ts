import { formatAda, LOVELACE, unitOf } from "../core/assets.js";
import { balanceOf, type Deposit } from "../core/deposit.js";

// Text for the terminal. Nothing here reads the chain.

export function formatAmount(quantity: bigint, unit: string): string {
  return unit === LOVELACE ? `${formatAda(quantity)} ada` : `${quantity} of ${unit}`;
}

export function formatTime(time: number): string {
  return new Date(time).toISOString();
}

/** Rows of a label and a value, with the values in one column. */
export function formatRows(rows: [label: string, value: string][]): string {
  const width = Math.max(...rows.map(([label]) => label.length)) + 2;
  return rows
    .map(([label, value]) => `${`${label}:`.padEnd(width)}${value}`)
    .join("\n");
}

/** A deposit and where its money is at `now` (POSIX ms). */
export function formatDeposit(deposit: Deposit, now: number): string {
  const { datum, payment } = deposit;
  const balance = balanceOf(deposit, now);
  const amount = (quantity: bigint) => formatAmount(quantity, unitOf(payment));
  return formatRows([
    ["Deposit", deposit.certificate],
    ["  pay", amount(balance.total)],
    ["  period", `${formatTime(datum.startTime)} to ${formatTime(datum.endTime)}`],
    ["  earned", amount(balance.earned)],
    ["  claimed", amount(balance.claimed)],
    ["  claimable", amount(balance.claimable)],
    ["  recovery", formatTime(datum.recoveryTime)],
    ["  contractor", datum.beneficiary.hash],
    ["  client", datum.locker.hash],
  ]);
}
