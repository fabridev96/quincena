use aiken/collection/dict
use aiken/collection/list
use cardano/assets.{PolicyId}
use cardano/transaction.{Transaction}
use deposit.{Config}

/// What to do with deposit certificates.
pub type Action {
  /// Lock a deposit and mint its certificate.
  Certify
  /// Destroy certificates. Whoever holds one can always burn it.
  Burn
}

/// Minting policy of the Quincena deposit certificate. One certificate proves
/// that one deposit followed every rule in `deposit.validate` when it was made.
validator deposit_certificate(config: Config) {
  mint(action: Action, policy_id: PolicyId, tx: Transaction) {
    let minted = tx.mint |> assets.tokens(policy_id) |> dict.to_pairs()
    when action is {
      Certify -> {
        // Exactly one certificate per transaction.
        expect [Pair(name, 1)] = minted
        deposit.validate(config, policy_id, name, tx)
      }
      Burn -> list.all(minted, fn(token) { token.2nd < 0 })
    }
  }

  else(_) {
    fail
  }
}
