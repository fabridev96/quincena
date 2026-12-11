import { formatAda, LOVELACE } from "./assets.js";

/** What the client and the contractor agree on. Times are POSIX ms. */
export type DepositTerms = {
  /** The contractor's address. */
  contractor: string;
  /** What is paid: "lovelace", or policy id + hex asset name. */
  unit: string;
  /** How much is paid, in the smallest unit of the asset. */
  amount: bigint;
  startTime: number;
  endTime: number;
  /** When the client can recover what was not claimed. */
  recoveryTime: number;
};

/** What the terms are checked against. */
export type TermsRules = {
  now: number;
  /** Minimum ms between the end of the period and the recovery date. */
  claimWindow: number;
  /** The least lovelace a deposit can hold. */
  minLovelace: bigint;
};

/** The terms break one or more rules. */
export class TermsError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(problems.join(" "));
    this.name = "TermsError";
    this.problems = problems;
  }
}

/**
 * Why the terms would not get a certificate, in words a user can read. The
 * policy checks the same rules on-chain; this only fails earlier.
 */
export function termsProblems(terms: DepositTerms, rules: TermsRules): string[] {
  const problems: string[] = [];
  if (terms.amount <= 0n) {
    problems.push("The amount must be greater than zero.");
  } else if (terms.unit === LOVELACE && terms.amount < rules.minLovelace) {
    problems.push(`The amount must be at least ${formatAda(rules.minLovelace)} ada.`);
  }
  if (terms.startTime <= rules.now) {
    problems.push("The period must start in the future: pay is locked in advance.");
  }
  if (terms.endTime <= terms.startTime) {
    problems.push("The period must end after it starts.");
  }
  const tooSoon = terms.recoveryTime < terms.endTime + rules.claimWindow;
  if (tooSoon || terms.recoveryTime <= terms.endTime) {
    problems.push("The contractor needs more time to claim after the period ends.");
  }
  return problems;
}
