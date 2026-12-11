import { serializeData, type UTxO } from "@meshsdk/core";
import {
  sortVestingBundle,
  type VestingDatum,
  vestingDatumToData,
  vestingScriptAddress,
} from "@contracts-library/meshjs";

import { LOVELACE } from "../core/assets.js";
import { certificateName } from "../core/certificate.js";

// A valid deposit, for the tests. Each test changes one thing.

export const POLICY = "bb".repeat(28);
export const CONTRACTOR = `cc${"00".repeat(26)}cc`;
export const CLIENT = `dd${"00".repeat(26)}dd`;
export const START = 1_000_000;
export const END = 2_000_000;

/** 1,000 ada. */
export const PAY = { policyId: "", assetName: "", total: 1_000_000_000n };

/** The terms, with no certificate yet. */
export const agreed: VestingDatum = {
  beneficiary: { kind: "key", hash: CONTRACTOR },
  locker: { kind: "key", hash: CLIENT },
  vesting: [PAY],
  startTime: START,
  endTime: END,
  recoveryTime: 2_600_000,
};

export const CERTIFICATE = certificateName(agreed, PAY);

export function withCertificate(terms: VestingDatum, name: string): VestingDatum {
  const certificate = { policyId: POLICY, assetName: name, total: 1n };
  return { ...terms, vesting: sortVestingBundle([...terms.vesting, certificate]) };
}

/** The datum of the deposit. */
export const datum = withCertificate(agreed, CERTIFICATE);

/** The deposit on chain. `certificate: null` leaves the certificate out. */
export function depositUtxo(
  change: {
    datum?: VestingDatum;
    lovelace?: bigint;
    certificate?: string | null;
    address?: string;
  } = {},
): UTxO {
  const name = change.certificate === undefined ? CERTIFICATE : change.certificate;
  const amount = [
    { unit: LOVELACE, quantity: String(change.lovelace ?? PAY.total) },
    ...(name === null ? [] : [{ unit: POLICY + name, quantity: "1" }]),
  ];
  return {
    input: { txHash: "00".repeat(32), outputIndex: 0 },
    output: {
      address: change.address ?? vestingScriptAddress(0),
      amount,
      plutusData: serializeData(vestingDatumToData(change.datum ?? datum), "Mesh"),
    },
  };
}
