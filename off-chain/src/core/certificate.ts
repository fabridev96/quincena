import {
  applyParamsToScript,
  mConStr0,
  resolveDataHash,
  resolveScriptHash,
} from "@meshsdk/core";
import {
  type VestedAsset,
  type VestingDatum,
  vestingDatumToData,
  vestingScript,
} from "@contracts-library/meshjs";

import { bundledValidator, LANGUAGE_VERSION } from "./blueprint.js";
import { type SettingsDeployment, settingsRefFor } from "./settings.js";

// The deposit certificate. Everything here mirrors ../../../on-chain/lib/deposit.ak.

const BPS_DENOMINATOR = 10_000n;

/**
 * One deployment of Quincena. It only holds public data. Every field is a
 * parameter of the `deposit_certificate` policy, so another value gives
 * another policy id.
 */
export type Deployment = {
  /** The Settings instance that can pause new deposits. */
  settings: SettingsDeployment;
  /** Payment key hash that receives the fee. */
  treasury: string;
  /** Fee in basis points (100 = 1%). */
  feeBps: number;
  /** Minimum ms between the end of a period and its recovery date. */
  claimWindow: number;
};

/** The minting policy of the certificates of a deployment. */
export type CertificatePolicy = {
  code: string;
  version: typeof LANGUAGE_VERSION;
  policyId: string;
};

export function certificatePolicy(deployment: Deployment): CertificatePolicy {
  const vesting = vestingScript();
  // The NFT is the same on every network; only its address changes.
  const settings = settingsRefFor(deployment.settings, 0);
  // Same order as `Config` on-chain.
  const config = mConStr0([
    resolveScriptHash(vesting.code, vesting.version),
    settings.policyId,
    settings.tokenName,
    deployment.treasury,
    deployment.feeBps,
    deployment.claimWindow,
  ]);
  const code = applyParamsToScript(bundledValidator("deposit_certificate.mint"), [
    config,
  ]);
  return {
    code,
    version: LANGUAGE_VERSION,
    policyId: resolveScriptHash(code, LANGUAGE_VERSION),
  };
}

/** The name of a deposit's certificate: a fingerprint of its terms. */
export function certificateName(datum: VestingDatum, payment: VestedAsset): string {
  return resolveDataHash(vestingDatumToData({ ...datum, vesting: [payment] }), "Mesh");
}

/** The fee for a payment, rounded down. */
export function feeFor(amount: bigint, feeBps: number): bigint {
  return (amount * BigInt(feeBps)) / BPS_DENOMINATOR;
}
