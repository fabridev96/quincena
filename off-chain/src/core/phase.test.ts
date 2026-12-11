import { describe, expect, it } from "vitest";

import { agreed, CLIENT, CONTRACTOR, END, START } from "../testing/fixtures.js";
import { phaseOf, rolesOf } from "./phase.js";

describe("the phase of a deposit", () => {
  it.each([
    [START - 1, "upcoming"],
    [START, "working"],
    [END - 1, "working"],
    [END, "ended"],
    [agreed.recoveryTime - 1, "ended"],
    [agreed.recoveryTime, "recoverable"],
  ])("at %i is %s", (now, phase) => {
    expect(phaseOf(agreed, now)).toBe(phase);
  });
});

describe("the roles of a wallet", () => {
  it.each([
    ["the contractor", [CONTRACTOR], { contractor: true, client: false }],
    ["the client", ["00", CLIENT], { contractor: false, client: true }],
    ["both", [CLIENT, CONTRACTOR], { contractor: true, client: true }],
    ["nobody", [], { contractor: false, client: false }],
  ])("%s", (_, keys, roles) => {
    expect(rolesOf(agreed, new Set(keys))).toEqual(roles);
  });

  it("never include a script", () => {
    const script = { kind: "script", hash: CONTRACTOR } as const;
    const terms = { ...agreed, beneficiary: script };
    expect(rolesOf(terms, new Set([CONTRACTOR])).contractor).toBe(false);
  });
});
