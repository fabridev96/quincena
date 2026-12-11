import {
  type DepositTerms,
  LOVELACE,
  parseAda,
  paymentKeyOf,
} from "quincena-off-chain";

import { DEPLOYMENT } from "../chain/config";
import { DAY, fromDateField, MINUTE, toDateField } from "../text/time";

// The form to make a deposit: what the user writes, and the terms that it means.

/** What is in each field. */
export type DepositForm = {
  contractor: string;
  ada: string;
  start: string;
  end: string;
  recovery: string;
};

/** Lengths of time that fill the dates of the form. */
export type Preset = {
  name: string;
  startsIn: number;
  length: number;
  claimWindow: number;
};

const MONTHS_TO_CLAIM = 60 * DAY;

const TEST: Preset = {
  name: "10-minute test",
  startsIn: 3 * MINUTE,
  length: 10 * MINUTE,
  claimWindow: DEPLOYMENT.claimWindow,
};

export const PRESETS: readonly Preset[] = [
  TEST,
  { name: "15 days", startsIn: DAY, length: 15 * DAY, claimWindow: MONTHS_TO_CLAIM },
  { name: "30 days", startsIn: DAY, length: 30 * DAY, claimWindow: MONTHS_TO_CLAIM },
];

/** The dates of a preset, from now. */
export function datesOf(
  preset: Preset,
  now: number,
): Pick<DepositForm, "start" | "end" | "recovery"> {
  const start = Math.ceil((now + preset.startsIn) / MINUTE) * MINUTE;
  const end = start + preset.length;
  return {
    start: toDateField(start),
    end: toDateField(end),
    recovery: toDateField(end + preset.claimWindow),
  };
}

export function emptyForm(now: number): DepositForm {
  return { contractor: "", ada: "", ...datesOf(TEST, now) };
}

/** The amount in the form, or null if it is not an amount. */
export function amountIn({ ada }: DepositForm): bigint | null {
  try {
    return parseAda(ada.trim().replaceAll(",", ""));
  } catch {
    return null;
  }
}

function isTestAddress(address: string): boolean {
  if (!address.startsWith("addr_test1")) return false;
  try {
    return paymentKeyOf(address) !== "";
  } catch {
    return false;
  }
}

/** The terms in the form, or what is wrong with it. */
export function termsIn(
  form: DepositForm,
): { terms: DepositTerms } | { problems: string[] } {
  const contractor = form.contractor.trim();
  const amount = amountIn(form);
  const startTime = fromDateField(form.start);
  const endTime = fromDateField(form.end);
  const recoveryTime = fromDateField(form.recovery);

  const problems: string[] = [];
  if (!isTestAddress(contractor)) {
    problems.push("The contractor's address must be a preprod address: addr_test1…");
  }
  if (amount === null) problems.push("The pay must be a number, like 1500 or 99.5.");
  if ([startTime, endTime, recoveryTime].some(Number.isNaN)) {
    problems.push("Fill in the three dates.");
  }
  if (amount === null || problems.length > 0) return { problems };
  return {
    terms: { contractor, unit: LOVELACE, amount, startTime, endTime, recoveryTime },
  };
}
