//// Tests for the deposit certificate. Every failing test starts from a valid
//// transaction and breaks one rule, so each rule is proven to matter.

use aiken/crypto.{ScriptHash}
use aiken/interval.{Interval}
use cardano/address.{Address, Script, VerificationKey}
use cardano/assets.{Assets, PolicyId}
use cardano/transaction.{
  Datum, DatumHash, InlineDatum, Input, NoDatum, Output, Transaction,
  placeholder,
}
use contracts_library/vesting/linear
use contracts_library/vesting/types.{VestedAsset, VestingDatum}
use deposit.{Config, certificate_name, fee_for}
use deposit_certificate.{Action, Burn, Certify}
use test_helpers.{
  mock_output_reference, test_settings_policy, test_settings_token_name,
  with_settings,
}

// ---------------------------------------------------------------- fixtures

const vesting_script: ScriptHash =
  #"aa0000000000000000000000000000000000000000000000000000aa"

const our_policy: PolicyId =
  #"bb0000000000000000000000000000000000000000000000000000bb"

const contractor = #"cc0000000000000000000000000000000000000000000000000000cc"

const client = #"dd0000000000000000000000000000000000000000000000000000dd"

const treasury = #"ee0000000000000000000000000000000000000000000000000000ee"

// Two payment tokens, one on each side of `our_policy` in the byte order that
// the vesting bundle must follow.
const low_token: PolicyId =
  #"0a00000000000000000000000000000000000000000000000000000a"

const high_token: PolicyId =
  #"ff0000000000000000000000000000000000000000000000000000ff"

const start = 1_000_000

const end = 2_000_000

const recovery = 2_600_000

const config: Config =
  Config {
    vesting_script,
    settings_policy: test_settings_policy,
    settings_token_name: test_settings_token_name,
    treasury,
    fee_bps: 100,
    claim_window: 600_000,
  }

/// 1,000 ada. The fee is 10 ada.
fn ada_payment() -> VestedAsset {
  VestedAsset {
    policy: assets.ada_policy_id,
    name: assets.ada_asset_name,
    total: 1_000_000_000,
  }
}

fn token_payment(policy: PolicyId) -> VestedAsset {
  VestedAsset { policy, name: "USD", total: 500_000 }
}

fn certificate(name: ByteArray) -> VestedAsset {
  VestedAsset { policy: our_policy, name, total: 1 }
}

/// Terms with no bundle yet.
fn terms() -> VestingDatum {
  VestingDatum {
    beneficiary: VerificationKey(contractor),
    locker: VerificationKey(client),
    vesting: [],
    start_time: start,
    end_time: end,
    recovery_time: recovery,
  }
}

/// The value a correct deposit of `payment` holds.
fn value_of(payment: VestedAsset, name: ByteArray) -> Assets {
  let base = if payment.policy == assets.ada_policy_id {
    assets.zero
  } else {
    assets.from_lovelace(2_000_000)
  }
  base
    |> assets.add(payment.policy, payment.name, payment.total)
    |> assets.add(our_policy, name, 1)
}

fn deposit_output(datum: VestingDatum, value: Assets) -> Output {
  Output {
    address: address.from_script(vesting_script),
    value,
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

fn fee_output(payment: VestedAsset, name: ByteArray) -> Output {
  Output {
    address: address.from_verification_key(treasury),
    value: assets.from_lovelace(1_000_000)
      |> assets.add(
          payment.policy,
          payment.name,
          fee_for(payment.total, config.fee_bps),
        ),
    datum: InlineDatum(name),
    reference_script: None,
  }
}

/// Everything a test can change in a deposit transaction.
type Deposit {
  datum: VestingDatum,
  payment: VestedAsset,
  name: ByteArray,
  output: Output,
  fee: Output,
  minted: Assets,
  range: Interval,
}

/// A correct deposit for these terms. The bundle goes in the order given.
fn deposit_with(
  terms: VestingDatum,
  payment: VestedAsset,
  certificate_first: Bool,
) -> Deposit {
  let name = certificate_name(terms, payment)
  let vesting = if certificate_first {
    [certificate(name), payment]
  } else {
    [payment, certificate(name)]
  }
  let datum = VestingDatum { ..terms, vesting }
  Deposit {
    datum,
    payment,
    name,
    output: deposit_output(datum, value_of(payment, name)),
    fee: fee_output(payment, name),
    minted: assets.from_asset(our_policy, name, 1),
    range: interval.entirely_before(start),
  }
}

fn valid_deposit() -> Deposit {
  deposit_with(terms(), ada_payment(), False)
}

fn to_tx(d: Deposit) -> Transaction {
  Transaction {
    ..placeholder,
    outputs: [d.output, d.fee],
    mint: d.minted,
    validity_range: d.range,
  }
    |> with_settings(False)
}

fn run(tx: Transaction, action: Action) -> Bool {
  deposit_certificate.deposit_certificate.mint(config, action, our_policy, tx)
}

fn certifies(d: Deposit) -> Bool {
  run(to_tx(d), Certify)
}

/// A deposit that is valid except for its bundle.
fn with_bundle(d: Deposit, vesting: List<VestedAsset>) -> Deposit {
  let datum = VestingDatum { ..d.datum, vesting }
  Deposit {
    ..d,
    datum,
    output: Output { ..d.output, datum: InlineDatum(datum) },
  }
}

// ---------------------------------------------------------- valid deposits

test certifies_a_deposit_in_ada() {
  certifies(valid_deposit())
}

test certifies_a_deposit_in_a_token_listed_before_the_certificate() {
  certifies(deposit_with(terms(), token_payment(low_token), False))
}

test certifies_a_deposit_in_a_token_listed_after_the_certificate() {
  certifies(deposit_with(terms(), token_payment(high_token), True))
}

test certifies_next_to_an_unrelated_mint() {
  let d = valid_deposit()
  certifies(Deposit { ..d, minted: assets.add(d.minted, low_token, "x", 5) })
}

test certifies_when_the_fee_is_higher_than_required() {
  let d = valid_deposit()
  let value = assets.add(d.fee.value, "", "", 7_000_000)
  certifies(Deposit { ..d, fee: Output { ..d.fee, value } })
}

// ------------------------------------------------------------------- pause

test fails_when_new_deposits_are_paused() fail {
  run(to_tx(valid_deposit()) |> with_settings(True), Certify)
}

test fails_without_the_settings_reference_input() fail {
  run(Transaction { ..to_tx(valid_deposit()), reference_inputs: [] }, Certify)
}

// -------------------------------------------------------- what gets minted

test fails_when_nothing_is_minted() fail {
  certifies(Deposit { ..valid_deposit(), minted: assets.zero })
}

test fails_when_minting_two_certificates() fail {
  let d = valid_deposit()
  certifies(Deposit { ..d, minted: assets.from_asset(our_policy, d.name, 2) })
}

test fails_when_minting_a_second_name() fail {
  let d = valid_deposit()
  certifies(
    Deposit { ..d, minted: assets.add(d.minted, our_policy, "other", 1) },
  )
}

/// Same transaction, but the certificate is named after other terms.
test fails_when_the_name_is_not_the_fingerprint_of_the_terms() fail {
  let payment = ada_payment()
  let name = certificate_name(
    VestingDatum { ..terms(), beneficiary: VerificationKey(client) },
    payment,
  )
  let datum = VestingDatum { ..terms(), vesting: [payment, certificate(name)] }
  certifies(
    Deposit {
      ..valid_deposit(),
      datum,
      name,
      output: deposit_output(datum, value_of(payment, name)),
      fee: fee_output(payment, name),
      minted: assets.from_asset(our_policy, name, 1),
    },
  )
}

// ------------------------------------------------------ the deposit output

test fails_without_a_deposit() fail {
  let d = valid_deposit()
  run(Transaction { ..to_tx(d), outputs: [d.fee] }, Certify)
}

test fails_with_two_deposits() fail {
  let d = valid_deposit()
  run(Transaction { ..to_tx(d), outputs: [d.output, d.output, d.fee] }, Certify)
}

test fails_when_a_second_deposit_hides_behind_a_stake_key() fail {
  let d = valid_deposit()
  let hidden = Output {
    ..d.output,
    address: address.with_delegation_key(d.output.address, client),
  }
  run(Transaction { ..to_tx(d), outputs: [d.output, hidden, d.fee] }, Certify)
}

fn at_address(address: Address) -> Bool {
  let d = valid_deposit()
  certifies(Deposit { ..d, output: Output { ..d.output, address } })
}

test fails_when_the_deposit_goes_to_another_script() fail {
  at_address(address.from_script(high_token))
}

test fails_when_the_deposit_goes_to_a_key() fail {
  at_address(address.from_verification_key(vesting_script))
}

test fails_when_the_deposit_has_a_stake_key() fail {
  at_address(
    address.with_delegation_key(address.from_script(vesting_script), client),
  )
}

test fails_when_the_deposit_carries_a_reference_script() fail {
  let d = valid_deposit()
  certifies(
    Deposit {
      ..d,
      output: Output { ..d.output, reference_script: Some(high_token) },
    },
  )
}

// --------------------------------------------------------------- the datum

fn with_raw_datum(datum: Datum) -> Bool {
  let d = valid_deposit()
  certifies(Deposit { ..d, output: Output { ..d.output, datum } })
}

test fails_without_a_datum() fail {
  with_raw_datum(NoDatum)
}

test fails_with_a_datum_hash() fail {
  with_raw_datum(DatumHash(valid_deposit().name))
}

test fails_with_a_datum_the_vesting_contract_cannot_read() fail {
  with_raw_datum(InlineDatum("not a vesting datum"))
}

// ------------------------------------------------------------ the schedule

fn with_schedule(start_time: Int, end_time: Int, recovery_time: Int) -> Bool {
  let custom = VestingDatum { ..terms(), start_time, end_time, recovery_time }
  certifies(deposit_with(custom, ada_payment(), False))
}

test certifies_with_the_shortest_claim_window() {
  with_schedule(start, end, end + 600_000)
}

test fails_when_the_claim_window_is_one_millisecond_short() fail {
  with_schedule(start, end, end + 599_999)
}

test fails_when_the_period_ends_when_it_starts() fail {
  with_schedule(start, start, recovery)
}

test fails_when_the_period_ends_before_it_starts() fail {
  with_schedule(end, start, recovery)
}

test fails_when_recovery_is_before_the_end() fail {
  with_schedule(start, end, end - 1)
}

/// With no claim window configured, recovery must still come after the end.
test fails_when_recovery_is_at_the_end_even_with_no_claim_window() fail {
  let custom = VestingDatum { ..terms(), recovery_time: end }
  deposit_certificate.deposit_certificate.mint(
    Config { ..config, claim_window: 0 },
    Certify,
    our_policy,
    to_tx(deposit_with(custom, ada_payment(), False)),
  )
}

fn at_time(range: Interval) -> Bool {
  certifies(Deposit { ..valid_deposit(), range })
}

test fails_when_the_period_may_have_started() fail {
  at_time(interval.entirely_before(start + 1))
}

test fails_when_the_deposit_is_made_at_the_start() fail {
  at_time(interval.before(start))
}

test fails_when_the_transaction_has_no_end_time() fail {
  at_time(interval.after(0))
}

// -------------------------------------------------------------- the bundle

test fails_when_the_bundle_is_empty() fail {
  certifies(with_bundle(valid_deposit(), []))
}

test fails_when_the_bundle_has_only_the_payment() fail {
  certifies(with_bundle(valid_deposit(), [ada_payment()]))
}

test fails_when_the_bundle_has_only_the_certificate() fail {
  let d = valid_deposit()
  certifies(with_bundle(d, [certificate(d.name)]))
}

/// The datum promises a token that is not there. The contractor could not claim
/// anything until the end of the period.
test fails_when_the_bundle_lists_a_third_asset() fail {
  let d = valid_deposit()
  certifies(
    with_bundle(
      d,
      [ada_payment(), certificate(d.name), token_payment(high_token)],
    ),
  )
}

test fails_when_the_bundle_is_out_of_order() fail {
  certifies(deposit_with(terms(), ada_payment(), True))
}

test fails_when_the_certificate_total_is_two() fail {
  let d = valid_deposit()
  certifies(
    with_bundle(
      d,
      [ada_payment(), VestedAsset { ..certificate(d.name), total: 2 }],
    ),
  )
}

test fails_when_the_bundle_lists_another_certificate() fail {
  certifies(with_bundle(valid_deposit(), [ada_payment(), certificate("other")]))
}

test fails_when_the_payment_is_zero() fail {
  certifies(
    deposit_with(
      terms(),
      VestedAsset { ..token_payment(low_token), total: 0 },
      False,
    ),
  )
}

// --------------------------------------------------------------- the value

fn holding(
  payment: VestedAsset,
  change: fn(Assets, ByteArray) -> Assets,
) -> Bool {
  let d = deposit_with(terms(), payment, False)
  let value = change(d.output.value, d.name)
  certifies(Deposit { ..d, output: Output { ..d.output, value } })
}

test fails_when_one_lovelace_is_missing() fail {
  holding(ada_payment(), fn(value, _) { assets.add(value, "", "", -1) })
}

test fails_when_there_is_one_extra_lovelace() fail {
  holding(ada_payment(), fn(value, _) { assets.add(value, "", "", 1) })
}

test fails_when_the_certificate_is_not_in_the_deposit() fail {
  holding(
    ada_payment(),
    fn(value, name) { assets.add(value, our_policy, name, -1) },
  )
}

test fails_when_there_is_an_unlisted_token() fail {
  holding(
    ada_payment(),
    fn(value, _) { assets.add(value, high_token, "spam", 1) },
  )
}

test fails_when_one_payment_token_is_missing() fail {
  holding(
    token_payment(low_token),
    fn(value, _) { assets.add(value, low_token, "USD", -1) },
  )
}

test fails_when_there_is_one_extra_payment_token() fail {
  holding(
    token_payment(low_token),
    fn(value, _) { assets.add(value, low_token, "USD", 1) },
  )
}

// ----------------------------------------------------------------- the fee

test fee_is_one_percent_rounded_down() {
  and {
    fee_for(1_000_000_000, 100) == 10_000_000,
    fee_for(199, 100) == 1,
    fee_for(99, 100) == 0,
    fee_for(1_000, 0) == 0,
  }
}

test fails_without_a_fee() fail {
  let d = valid_deposit()
  run(Transaction { ..to_tx(d), outputs: [d.output] }, Certify)
}

fn with_fee(change: fn(Output) -> Output) -> Bool {
  let d = valid_deposit()
  certifies(Deposit { ..d, fee: change(d.fee) })
}

test certifies_with_the_exact_fee() {
  with_fee(
    fn(fee) { Output { ..fee, value: assets.from_lovelace(10_000_000) } },
  )
}

test fails_when_the_fee_is_one_lovelace_short() fail {
  with_fee(fn(fee) { Output { ..fee, value: assets.from_lovelace(9_999_999) } })
}

test fails_when_the_fee_goes_to_another_key() fail {
  with_fee(
    fn(fee) { Output { ..fee, address: address.from_verification_key(client) } },
  )
}

test fails_when_the_fee_goes_to_a_script_with_the_treasury_hash() fail {
  with_fee(fn(fee) { Output { ..fee, address: address.from_script(treasury) } })
}

test fails_when_the_fee_has_no_certificate_name() fail {
  with_fee(fn(fee) { Output { ..fee, datum: NoDatum } })
}

test fails_when_the_fee_names_another_certificate() fail {
  with_fee(fn(fee) { Output { ..fee, datum: InlineDatum("other") } })
}

/// The payment is in a token but the fee is paid in ada.
test fails_when_the_fee_is_in_another_asset() fail {
  let d = deposit_with(terms(), token_payment(low_token), False)
  certifies(
    Deposit {
      ..d,
      fee: Output { ..d.fee, value: assets.from_lovelace(100_000_000) },
    },
  )
}

// -------------------------------------------------------------------- burn

fn burn_tx(minted: Assets) -> Transaction {
  Transaction { ..placeholder, mint: minted }
}

test burns_one_certificate() {
  run(burn_tx(assets.from_asset(our_policy, "a", -1)), Burn)
}

test burns_several_certificates() {
  run(
    burn_tx(
      assets.from_asset(our_policy, "a", -1) |> assets.add(our_policy, "b", -2),
    ),
    Burn,
  )
}

test fails_to_mint_with_the_burn_action() fail {
  run(burn_tx(assets.from_asset(our_policy, "a", 1)), Burn)
}

test fails_to_mint_one_while_burning_another() fail {
  run(
    burn_tx(
      assets.from_asset(our_policy, "a", -1) |> assets.add(our_policy, "b", 1),
    ),
    Burn,
  )
}

// ------------------------------------------- together with linear vesting
// These call the claim rules of contracts-library on a certified deposit.

/// The contractor claims at `now` and leaves `left` in the contract.
fn claim(now: Int, left: Option<Assets>) -> Bool {
  let d = valid_deposit()
  let own_input = Input {
    output_reference: mock_output_reference(0),
    output: d.output,
  }
  let outputs = when left is {
    Some(value) -> [Output { ..d.output, value }]
    None -> []
  }
  linear.validate_claim(
    d.datum,
    d.output,
    Transaction {
      ..placeholder,
      inputs: [own_input],
      outputs,
      validity_range: interval.after(now),
      extra_signatories: [contractor],
    },
  )
}

fn remainder(lovelace: Int) -> Assets {
  value_of(
    VestedAsset { ..ada_payment(), total: lovelace },
    valid_deposit().name,
  )
}

test contractor_claims_40_percent_at_40_percent_of_the_period() {
  claim(1_400_000, Some(remainder(600_000_000)))
}

test contractor_cannot_claim_more_than_earned() fail {
  claim(1_400_000, Some(remainder(599_999_999)))
}

test certificate_cannot_leave_one_millisecond_before_the_end() fail {
  claim(end - 1, Some(assets.from_lovelace(1_000_000_000)))
}

test contractor_takes_everything_at_the_end() {
  claim(end, None)
}

// --------------------------------------------------- the certificate name

/// The off-chain code must compute the same name for the same terms.
test certificate_name_matches_the_off_chain_code() {
  certificate_name(terms(), ada_payment()) == #"58510c546ff8cda536bdcef001930c2e4a5010c50145e3f0da6c9189528df283"
}

test certificate_name_changes_with_every_term() {
  let name = certificate_name(terms(), ada_payment())
  let other = fn(datum) { certificate_name(datum, ada_payment()) != name }
  and {
    other(VestingDatum { ..terms(), beneficiary: VerificationKey(client) }),
    other(VestingDatum { ..terms(), beneficiary: Script(contractor) }),
    other(VestingDatum { ..terms(), locker: VerificationKey(contractor) }),
    other(VestingDatum { ..terms(), start_time: start + 1 }),
    other(VestingDatum { ..terms(), end_time: end + 1 }),
    other(VestingDatum { ..terms(), recovery_time: recovery + 1 }),
    certificate_name(terms(), token_payment(low_token)) != name,
    certificate_name(
      terms(),
      VestedAsset { ..ada_payment(), total: 1_000_000_001 },
    ) != name,
  }
}
