import { serializeData, type UTxO } from "@meshsdk/core";
import { type VestingDatum, vestingDatumToData } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import {
  agreed,
  CERTIFICATE,
  CLIENT,
  datum,
  depositUtxo,
  END,
  PAY,
  POLICY,
  START,
  withCertificate,
} from "../testing/fixtures.js";
import { balanceOf, decodeVestingDatum, readDeposit } from "./deposit.js";

const read = (utxo: UTxO) => readDeposit(utxo, { policyId: POLICY, networkId: 0 });

describe("vesting datum", () => {
  it("is the same after encoding and decoding", () => {
    const terms: VestingDatum = {
      ...datum,
      locker: { kind: "script", hash: CLIENT },
    };
    const cbor = serializeData(vestingDatumToData(terms), "Mesh");
    expect(decodeVestingDatum(cbor)).toEqual(terms);
  });

  it("rejects other data", () => {
    const cbor = serializeData({ alternative: 0, fields: [1, 2] }, "Mesh");
    expect(() => decodeVestingDatum(cbor)).toThrow(/not a vesting datum/);
  });
});

describe("reading a deposit", () => {
  it("accepts a deposit with its certificate", () => {
    const deposit = read(depositUtxo());
    expect(deposit.certificate).toBe(CERTIFICATE);
    expect(deposit.payment).toEqual(PAY);
    expect(deposit.datum).toEqual(datum);
  });

  it("rejects money at another address", () => {
    const address = "addr_test1vqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqd9tg5t";
    expect(() => read(depositUtxo({ address }))).toThrow(/not in the vesting contract/);
  });

  it("rejects a deposit with no datum", () => {
    const value = depositUtxo();
    delete value.output.plutusData;
    expect(() => read(value)).toThrow(/no terms/);
  });

  it("rejects a deposit that never had a certificate", () => {
    expect(() => read(depositUtxo({ datum: agreed, certificate: null }))).toThrow(
      /no certificate/,
    );
  });

  it("rejects a deposit that only claims to have a certificate", () => {
    expect(() => read(depositUtxo({ certificate: null }))).toThrow(/no certificate/);
  });

  it("rejects an old certificate used for other terms", () => {
    const later = withCertificate({ ...agreed, endTime: END + 1 }, CERTIFICATE);
    expect(() => read(depositUtxo({ datum: later }))).toThrow(/other terms/);
  });

  it("rejects a deposit with a third asset", () => {
    const extra = { policyId: "ff".repeat(28), assetName: "", total: 1n };
    const bigger = { ...datum, vesting: [...datum.vesting, extra] };
    expect(() => read(depositUtxo({ datum: bigger }))).toThrow(/other terms/);
  });
});

describe("balance", () => {
  const ada = (value: number) => BigInt(value * 1_000_000);

  it.each([
    ["before the start", START - 1, 0, 0],
    ["at the start", START, 0, 0],
    ["at 40% of the period", START + 400_000, 400, 400],
    ["at the end", END, 1000, 1000],
    ["after the end", END + 1, 1000, 1000],
  ])("%s", (_, now, earned, claimable) => {
    expect(balanceOf(read(depositUtxo()), now)).toEqual({
      total: ada(1000),
      earned: ada(earned),
      claimed: 0n,
      claimable: ada(claimable),
    });
  });

  it("subtracts what was claimed before", () => {
    const deposit = read(depositUtxo({ lovelace: ada(700) })); // 300 claimed
    expect(balanceOf(deposit, START + 400_000)).toMatchObject({
      claimed: ada(300),
      claimable: ada(100),
    });
  });

  it("is never negative", () => {
    const deposit = read(depositUtxo({ lovelace: ada(700) }));
    expect(balanceOf(deposit, START).claimable).toBe(0n);
  });
});
