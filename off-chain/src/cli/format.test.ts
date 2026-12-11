import { describe, expect, it } from "vitest";

import { readDeposit } from "../core/deposit.js";
import { CERTIFICATE, depositUtxo, POLICY, START } from "../testing/fixtures.js";
import { formatAmount, formatDeposit } from "./format.js";

describe("terminal text", () => {
  it("shows ada and tokens", () => {
    expect(formatAmount(1_500_000n, "lovelace")).toBe("1.5 ada");
    expect(formatAmount(7n, "abcd")).toBe("7 of abcd");
  });

  it("shows where the money of a deposit is", () => {
    const utxo = depositUtxo({ lovelace: 900_000_000n });
    const deposit = readDeposit(utxo, { policyId: POLICY, networkId: 0 });
    const text = formatDeposit(deposit, START + 400_000);
    expect(text).toContain(CERTIFICATE);
    expect(text).toMatch(/pay: +1000 ada/);
    expect(text).toMatch(/earned: +400 ada/);
    expect(text).toMatch(/claimed: +100 ada/);
    expect(text).toMatch(/claimable: +300 ada/);
  });
});
