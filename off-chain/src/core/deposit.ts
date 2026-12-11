import { deserializeDatum, type UTxO } from "@meshsdk/core";
import {
  type Credential,
  type VestedAsset,
  vestedQuantity,
  type VestingDatum,
  vestingScriptAddress,
} from "@contracts-library/meshjs";

import { quantityOf, unitOf } from "./assets.js";
import { certificateName } from "./certificate.js";
import {
  bytesOf,
  constructorOf,
  fieldsOf,
  integerOf,
  listOf,
  type PlutusJson,
} from "./plutus-json.js";

/** A deposit that has a valid certificate. */
export type Deposit = {
  utxo: UTxO;
  datum: VestingDatum;
  /** The full pay of the period. */
  payment: VestedAsset;
  /** The certificate name. It identifies the deposit. */
  certificate: string;
};

/** Which deposits are ours. */
export type DepositScope = {
  /** The policy id of the certificates. */
  policyId: string;
  networkId: 0 | 1;
};

// --------------------------------------------------------------- the datum

function credentialFrom(value: PlutusJson | undefined): Credential {
  const isScript = constructorOf(value) === 1;
  const [hash] = fieldsOf(value, isScript ? 1 : 0, 1);
  return { kind: isScript ? "script" : "key", hash: bytesOf(hash) };
}

function assetFrom(value: PlutusJson): VestedAsset {
  const [policyId, assetName, total] = fieldsOf(value, 0, 3);
  return {
    policyId: bytesOf(policyId),
    assetName: bytesOf(assetName),
    total: integerOf(total),
  };
}

/** Decode the inline datum of a deposit. Throws if it is not a vesting datum. */
export function decodeVestingDatum(cbor: string): VestingDatum {
  try {
    const fields = fieldsOf(deserializeDatum<PlutusJson>(cbor), 0, 6);
    const [beneficiary, locker, vesting, startTime, endTime, recoveryTime] = fields;
    return {
      beneficiary: credentialFrom(beneficiary),
      locker: credentialFrom(locker),
      vesting: listOf(vesting).map(assetFrom),
      startTime: Number(integerOf(startTime)),
      endTime: Number(integerOf(endTime)),
      recoveryTime: Number(integerOf(recoveryTime)),
    };
  } catch (cause) {
    throw new Error("The datum is not a vesting datum", { cause });
  }
}

// ------------------------------------------------------------- the deposit

/**
 * Read a UTxO as a deposit. Throws, with the reason, unless it is at the
 * vesting address and holds a certificate that matches its terms.
 *
 * This is how a contractor knows that a deposit is safe. They still have to
 * check that the amount, the asset and the dates are what they agreed.
 */
export function readDeposit(utxo: UTxO, scope: DepositScope): Deposit {
  const { address, plutusData } = utxo.output;
  if (address !== vestingScriptAddress(scope.networkId)) {
    throw new Error("The money is not in the vesting contract");
  }
  if (plutusData === undefined) {
    throw new Error("The deposit has no terms");
  }
  const datum = decodeVestingDatum(plutusData);

  const isCertificate = (asset: VestedAsset) => asset.policyId === scope.policyId;
  const certificate = datum.vesting.find(isCertificate);
  if (certificate === undefined || quantityOf(utxo, unitOf(certificate)) < 1n) {
    throw new Error("The deposit has no certificate");
  }

  const [payment, ...others] = datum.vesting.filter((asset) => !isCertificate(asset));
  if (
    payment === undefined ||
    others.length > 0 ||
    certificate.assetName !== certificateName(datum, payment)
  ) {
    throw new Error("The certificate belongs to other terms");
  }
  return { utxo, datum, payment, certificate: certificate.assetName };
}

/** Where the money of a deposit is at a given time. */
export type Balance = {
  /** The full pay of the period. */
  total: bigint;
  /** What the contractor has earned so far. */
  earned: bigint;
  /** What the contractor already claimed. */
  claimed: bigint;
  /** What the contractor can claim now. */
  claimable: bigint;
};

/** Work out the balance of a deposit at `now` (POSIX ms). */
export function balanceOf(deposit: Deposit, now: number): Balance {
  const { payment, datum, utxo } = deposit;
  const { total } = payment;
  const earned = vestedQuantity(total, datum.startTime, datum.endTime, now);
  // Near the end the deposit can hold some extra ada, because every UTxO needs
  // a minimum. Never report a negative amount because of it.
  const held = quantityOf(utxo, unitOf(payment));
  const claimed = total > held ? total - held : 0n;
  const claimable = earned > claimed ? earned - claimed : 0n;
  return { total, earned, claimed, claimable };
}
