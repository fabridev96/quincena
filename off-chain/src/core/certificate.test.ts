import { describe, expect, it } from "vitest";

import {
  agreed,
  CERTIFICATE,
  CLIENT,
  CONTRACTOR,
  END,
  PAY,
  START,
} from "../testing/fixtures.js";
import { hasBundledBlueprint } from "./blueprint.js";
import {
  certificateName,
  certificatePolicy,
  type Deployment,
  feeFor,
} from "./certificate.js";

describe("certificate", () => {
  it("has the same name as the on-chain code gives it", () => {
    // The same value is in ../../../on-chain/validators/deposit_certificate.test.ak.
    expect(CERTIFICATE).toBe(
      "58510c546ff8cda536bdcef001930c2e4a5010c50145e3f0da6c9189528df283",
    );
  });

  it("has another name if any term changes", () => {
    const names = [
      agreed,
      { ...agreed, beneficiary: { kind: "key", hash: CLIENT } as const },
      { ...agreed, locker: { kind: "key", hash: CONTRACTOR } as const },
      { ...agreed, startTime: START + 1 },
      { ...agreed, endTime: END + 1 },
      { ...agreed, recoveryTime: agreed.recoveryTime + 1 },
    ].map((terms) => certificateName(terms, PAY));
    names.push(certificateName(agreed, { ...PAY, total: PAY.total + 1n }));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe.runIf(hasBundledBlueprint())("certificate policy", () => {
  const deployment: Deployment = {
    settings: {
      seedUtxo: { txHash: "00".repeat(32), outputIndex: 0 },
      authKeyHash: CLIENT,
      applyDelay: 0,
    },
    treasury: CLIENT,
    feeBps: 100,
    claimWindow: 60_000,
  };

  it("has another policy id if any rule changes", () => {
    const seedUtxo = { txHash: "00".repeat(32), outputIndex: 1 };
    const ids = [
      deployment,
      { ...deployment, settings: { ...deployment.settings, seedUtxo } },
      { ...deployment, treasury: CONTRACTOR },
      { ...deployment, feeBps: 0 },
      { ...deployment, claimWindow: 0 },
    ].map((each) => certificatePolicy(each).policyId);
    expect(ids[0]).toMatch(/^[0-9a-f]{56}$/);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("fee", () => {
  it.each([
    [1_000_000_000n, 100, 10_000_000n],
    [199n, 100, 1n], // rounded down
    [99n, 100, 0n],
    [1_000n, 0, 0n],
  ])("of %s at %s basis points is %s", (amount, bps, fee) => {
    expect(feeFor(amount, bps)).toBe(fee);
  });
});
