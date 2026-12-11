import { describe, expect, it } from "vitest";

import { assetOf, formatAda, LOVELACE, parseAda, unitOf } from "./assets.js";

describe("ada amounts", () => {
  it.each([
    [0n, "0"],
    [1n, "0.000001"],
    [1_500_000n, "1.5"],
    [1_000_000_000n, "1000"],
    // More than a JavaScript number can hold exactly.
    [9_007_199_254_740_993n, "9007199254.740993"],
  ])("%s lovelace is %s ada", (lovelace, text) => {
    expect(formatAda(lovelace)).toBe(text);
    expect(parseAda(text)).toBe(lovelace);
  });

  it.each(["", "ten", "-1", "1.", ".5", "1,5", "1e3", "0.1234567"])(
    "%j is not an amount",
    (text) => {
      expect(() => parseAda(text)).toThrow(/not an amount of ada/);
    },
  );
});

describe("asset units", () => {
  it.each([LOVELACE, "ab".repeat(28), `${"ab".repeat(28)}555344`])("%s", (unit) => {
    expect(unitOf(assetOf(unit, 1n))).toBe(unit);
  });
});
