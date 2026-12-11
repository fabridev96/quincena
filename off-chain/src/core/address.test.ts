import { vestingScriptAddress } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import { paymentKeyOf } from "./address.js";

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
