//// The rules a Quincena deposit must follow to get a certificate.
//// See `spec/quincena.md`.
////
//// The linear vesting contract of contracts-library does not run when funds
//// are locked, so it cannot reject a bad deposit. These rules run at that
//// moment, inside the minting policy of the deposit certificate.

use aiken/cbor
use aiken/collection/list
use aiken/crypto.{ScriptHash, VerificationKeyHash}
use aiken/interval
use cardano/address.{Script}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{InlineDatum, Output, Transaction}
use contracts_library/vesting/linear
use contracts_library/vesting/types.{VestedAsset, VestingDatum}
use protocol_settings

/// Set once, when Quincena is deployed. A different value gives a different
/// policy id, so nobody can change the rules of certificates already minted.
pub type Config {
  /// Hash of the linear vesting validator of contracts-library.
  vesting_script: ScriptHash,
  /// The Settings instance that can pause new certificates.
  settings_policy: PolicyId,
  settings_token_name: AssetName,
  /// The key that receives the fee.
  treasury: VerificationKeyHash,
  /// Fee on the payment, in basis points (100 = 1%).
  fee_bps: Int,
  /// Minimum time, in milliseconds, between the end of the period and the
  /// moment the client can recover what was not claimed.
  claim_window: Int,
}

const bps_denominator = 10_000

/// The name of a deposit's certificate: a fingerprint of the deposit terms
/// (who pays, who gets paid, how much and when).
///
/// After the period ends the certificate is free to move. Because its name
/// depends on the terms, it cannot vouch for a deposit with other terms.
pub fn certificate_name(datum: VestingDatum, payment: VestedAsset) -> AssetName {
  let terms: Data = VestingDatum { ..datum, vesting: [payment] }
  terms |> cbor.serialise |> crypto.blake2b_256
}

/// The fee for a payment. It is rounded down.
pub fn fee_for(payment_total: Int, fee_bps: Int) -> Int {
  payment_total * fee_bps / bps_denominator
}

/// May this transaction mint one certificate called `name`?
pub fn validate(
  config: Config,
  policy_id: PolicyId,
  name: AssetName,
  tx: Transaction,
) -> Bool {
  let deposit = find_deposit(config, tx)
  expect InlineDatum(raw_datum) = deposit.datum
  expect datum: VestingDatum = raw_datum

  // A total of 1 vests only at `end_time`, because the vesting contract rounds
  // down. So the certificate stays with the money until then.
  let certificate = VestedAsset { policy: policy_id, name, total: 1 }
  let payment = find_payment(datum.vesting, certificate)

  and {
    accepts_deposits(config, tx),
    name == certificate_name(datum, payment),
    payment.total > 0,
    schedule_is_valid(config, datum, tx),
    holds_exactly(deposit, payment, certificate),
    fee_is_paid(config, payment, name, tx),
  }
}

/// New deposits are not paused.
fn accepts_deposits(config: Config, tx: Transaction) -> Bool {
  let settings = protocol_settings.read(
    tx,
    config.settings_policy,
    config.settings_token_name,
  )
  !settings.pause_protocol
}

/// The only output at the vesting script. It has no stake key, so nobody keeps
/// the staking rewards. Fails if there are more, so none can be hidden.
fn find_deposit(config: Config, tx: Transaction) -> Output {
  expect [deposit] = list.filter(
    tx.outputs,
    fn(output) {
      output.address.payment_credential == Script(config.vesting_script)
    },
  )
  expect deposit.address == address.from_script(config.vesting_script)
  expect deposit.reference_script == None
  deposit
}

/// The asset next to the certificate. Fails unless there are exactly two
/// assets, in the order that the vesting contract needs.
fn find_payment(
  bundle: List<VestedAsset>,
  certificate: VestedAsset,
) -> VestedAsset {
  expect linear.bundle_well_formed(bundle)
  expect [first, second] = bundle
  if first == certificate {
    second
  } else {
    expect second == certificate
    first
  }
}

/// The money is locked before the period starts, the dates are in order, and
/// the contractor has enough time to claim after the end.
fn schedule_is_valid(
  config: Config,
  datum: VestingDatum,
  tx: Transaction,
) -> Bool {
  and {
    interval.is_entirely_before(tx.validity_range, datum.start_time),
    datum.start_time < datum.end_time,
    datum.end_time < datum.recovery_time,
    datum.end_time + config.claim_window <= datum.recovery_time,
  }
}

/// The deposit holds the payment and the certificate, and nothing else. A
/// payment in a token also carries ada, because every UTxO needs some.
fn holds_exactly(
  deposit: Output,
  payment: VestedAsset,
  certificate: VestedAsset,
) -> Bool {
  let expected = assets.from_asset(payment.policy, payment.name, payment.total)
    |> assets.add(certificate.policy, certificate.name, certificate.total)
  let locked = if payment.policy == assets.ada_policy_id {
    deposit.value
  } else {
    assets.without_lovelace(deposit.value)
  }
  locked == expected
}

/// The treasury receives the fee, in the same asset as the payment. The output
/// carries the certificate name, so one output cannot pay for anything else.
fn fee_is_paid(
  config: Config,
  payment: VestedAsset,
  name: AssetName,
  tx: Transaction,
) -> Bool {
  let fee = fee_for(payment.total, config.fee_bps)
  list.any(
    tx.outputs,
    fn(output) {
      and {
        output.address == address.from_verification_key(config.treasury),
        output.datum == InlineDatum(name),
        assets.quantity_of(output.value, payment.policy, payment.name) >= fee,
      }
    },
  )
}
