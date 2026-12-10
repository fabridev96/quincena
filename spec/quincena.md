# Quincena: guaranteed pay for remote contractors

## Overview

A **client** locks a contractor's pay before the work period starts. The pay is
released little by little, in a straight line, and the **contractor** can claim
what they have earned at any time. The client cannot take it back during the
period.

Quincena has two on-chain parts:

| Part | Origin | Runs when |
|------|--------|-----------|
| Linear vesting validator | [contracts-library](https://github.com/input-output-hk/contracts-library), not modified | Money leaves the contract |
| `deposit_certificate` minting policy | Written for this project | Money enters the contract |

The vesting validator does not run when money enters the contract, so it cannot
reject a bad deposit. For example, a deposit that starts after it ends locks the
money forever. The `deposit_certificate` policy closes that gap: it mints a
**certificate** only when the deposit is correct.

## Actors

| Actor | Role |
|-------|------|
| Client | Makes the deposit and pays the fee. Recovers what is left after the recovery date. It is the `locker` of the vesting contract. |
| Contractor | Checks the deposit, then claims. It is the `beneficiary` of the vesting contract. |
| Treasury | Receives the fee. |
| Admin | Can pause new certificates through a Settings instance of contracts-library. |

## Assets

- **Payment**: ada or one native token.
- **Certificate**: a token of the `deposit_certificate` policy. Its name is
  `blake2b_256(cbor(terms))`, where `terms` is the vesting datum with the
  payment as its only asset. One certificate is locked with each deposit.

The certificate is listed in the vesting datum with a total of 1. The vesting
contract rounds down, so 0 certificates are released before the end and 1 at
the end. This keeps the certificate next to the money for the whole period, and
leaves the contractor with a receipt of the finished month.

## The `deposit_certificate` policy

### Parameters (`Config`)

| Field | Meaning |
|-------|---------|
| `vesting_script` | Hash of the vesting validator |
| `settings_policy`, `settings_token_name` | The Settings NFT |
| `treasury` | Key hash that receives the fee |
| `fee_bps` | Fee in basis points (100 = 1%) |
| `claim_window` | Minimum milliseconds between the end and the recovery date |

The parameters are part of the policy id. Changing them creates a new policy and
does not affect existing certificates.

### Redeemer `Certify`

All of these must hold:

| # | Rule | Why |
|---|------|-----|
| C1 | The Settings UTxO is a reference input and `pause_protocol` is `False` | The admin can stop new deposits if a bug is found |
| C2 | Exactly one certificate is minted, and no other token of this policy | One certificate for one deposit |
| C3 | Exactly one output goes to the vesting script, with no stake key and no reference script | Nobody can hide a second deposit or keep the staking rewards |
| C4 | The output has an inline `VestingDatum` | The vesting contract rejects anything else |
| C5 | The datum lists two assets, in order: one payment greater than 0, and the certificate with a total of 1 | A longer list could make a claim too expensive to run |
| C6 | The certificate name is the fingerprint of the terms | An old certificate cannot vouch for other terms |
| C7 | The transaction is only valid before `start_time` | The money is there before the work starts |
| C8 | `start_time < end_time < recovery_time` | Otherwise the money can be locked forever |
| C9 | `end_time + claim_window <= recovery_time` | The contractor has time to claim |
| C10 | The output holds exactly the payment and the certificate (a payment in a token also carries some ada) | Less blocks claims, and more is not protected |
| C11 | An output to the treasury holds at least `payment * fee_bps / 10000` of the payment asset, with the certificate name as inline datum | The fee is paid, and one output cannot count twice |

### Redeemer `Burn`

Every token of this policy in the transaction is burned. Anyone who holds a
certificate can burn it.

## Transactions

### Deposit (client)

| | |
|---|---|
| Inputs | The client's UTxOs |
| Reference inputs | The Settings UTxO |
| Mint | `+1` certificate, redeemer `Certify` |
| Outputs | The deposit, at the vesting address; the fee, at the treasury address |
| Validity | Ends at or before `start_time` |

### Claim (contractor)

The `Claim` action of the vesting contract. Before the end, a new output at the
vesting address keeps what is not earned yet and the certificate.

### Recover (client)

The `Cancel` action of the vesting contract, after `recovery_time`.

## How a contractor checks a deposit

1. The UTxO is at the vesting address and holds a certificate of our policy.
2. The certificate name matches the terms in the datum.
3. The `beneficiary` is the contractor's key.
4. The asset, the amount and the dates are what both sides agreed.

Steps 1 and 2 prove that the deposit followed rules C1 to C11. Steps 3 and 4 are
the part that only the contractor can judge.

## Invariants

1. **Paid in advance.** A certificate exists only if the full payment was locked
   before the period started.
2. **No early release.** The contractor never gets more than
   `payment * (now - start) / (end - start)`. The vesting contract enforces it.
3. **No clawback.** Nobody takes the money back before `recovery_time`, which is
   at least `claim_window` after the end.
4. **The admin cannot touch deposits.** Pausing stops new certificates only.
   Claims and recoveries do not read Settings.
5. **A certificate means one thing.** Its name is bound to its terms, so it
   cannot be moved to a deposit with other terms.

## Known limits

- **Quality of work.** There is no dispute process. The client's risk is the
  deposit of the current period.
- **Any token can be a payment.** The certificate proves the amount, not that
  the token has value. The app must show which token it is.
- **After the end, a certificate can move.** It can be locked again with the
  same terms, but those terms are already over.
- **Unused pay.** After `recovery_time` the client can recover everything left,
  including pay that was earned but not claimed.
- **Not audited.** contracts-library is a preview release, and so is this code.
