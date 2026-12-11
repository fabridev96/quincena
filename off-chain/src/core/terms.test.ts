import { describe, expect, it } from "vitest";

import { END, START } from "../testing/fixtures.js";
import { LOVELACE } from "./assets.js";
import { type DepositTerms, TermsError, termsProblems } from "./terms.js";

const MINUTE = 60_000;

describe("terms", () => {
  const rules = { now: START, claimWindow: 10 * MINUTE, minLovelace: 2_000_000n };
  const good: DepositTerms = {
    contractor: "",
    unit: LOVELACE,
    amount: 2_000_000n,
    startTime: START + 1,
    endTime: END,
    recoveryTime: END + 10 * MINUTE,
  };

  it("accepts good terms", () => {
    expect(termsProblems(good, rules)).toEqual([]);
  });

  it.each<[string, Partial<DepositTerms>, RegExp]>([
    ["an amount of zero", { amount: 0n }, /greater than zero/],
    ["an amount that is too small", { amount: 1_999_999n }, /at least 2 ada/],
    ["a period that started", { startTime: START }, /start in the future/],
    [
      "a period that ends when it starts",
      { endTime: START + 1 },
      /end after it starts/,
    ],
    [
      "a short time to claim",
      { recoveryTime: END + 10 * MINUTE - 1 },
      /more time to claim/,
    ],
  ])("rejects %s", (_, change, message) => {
    const problems = termsProblems({ ...good, ...change }, rules);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
  });

  it("needs a recovery date after the end, even with no time to claim", () => {
    const rulesWithoutWindow = { ...rules, claimWindow: 0 };
    expect(
      termsProblems({ ...good, recoveryTime: END }, rulesWithoutWindow),
    ).toHaveLength(1);
  });

  it("are all reported together", () => {
    const error = new TermsError(
      termsProblems({ ...good, amount: 0n, startTime: START }, rules),
    );
    expect(error.problems).toHaveLength(2);
    expect(error.message).toMatch(/greater than zero.*start in the future/);
  });
});
