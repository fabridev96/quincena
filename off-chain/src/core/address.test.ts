import { vestingScriptAddress } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import { addressOfKey, paymentKeyOf, paymentKeyOfHex } from "./address.js";

describe("the payment key of an address", () => {
  it("is in the address", () => {
    const address = "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t";
    expect(paymentKeyOf(address)).toBe("00".repeat(28));
  });

  it("does not exist for other text", () => {
    expect(() => paymentKeyOf("hello")).toThrow(/not a Cardano address/);
  });

  it("does not exist for a contract", () => {
    expect(() => paymentKeyOf(vestingScriptAddress(0))).toThrow(/wallet/);
  });
});

describe("the payment key of an address in hex", () => {
  const KEY = "ab".repeat(28);
  const STAKE = "cd".repeat(28);

  it.each([`00${KEY}${STAKE}`, `01${KEY}${STAKE}`, `60${KEY}`])("%s", (address) => {
    expect(paymentKeyOfHex(address)).toBe(KEY);
  });

  it.each([
    ["a contract", `70${KEY}`],
    ["a contract with a stake key", `10${KEY}${STAKE}`],
    ["a stake address", `e0${STAKE}`],
    ["other text", "hello"],
  ])("%s has none", (_, address) => {
    expect(paymentKeyOfHex(address)).toBeNull();
  });
});

describe("the address of a payment key", () => {
  it("belongs to that key, on its network", () => {
    const key = "ab".repeat(28);
    expect(paymentKeyOf(addressOfKey(key, 0))).toBe(key);
    expect(addressOfKey(key, 0)).toMatch(/^addr_test1/);
    expect(addressOfKey(key, 1)).toMatch(/^addr1/);
  });
});
