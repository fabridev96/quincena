# Development principles

How we write code in Quincena, and why.

## Before each commit

```bash
just fmt     # format the code
just lint    # check the format, the types, the structure and the language
just test    # run every test
```

## Five rules

1. **The contract decides; the app only helps.** Every rule that protects money
   is on-chain. The TypeScript code checks the same rules, but only to show a
   clear error before the user pays for a transaction that would fail.
2. **The less on-chain code, the better.** We use contracts-library with no
   changes. Our own contract has one job: to check deposits.
3. **No rule without a test that breaks it.** Each failing test starts from a
   valid transaction and breaks one thing. If we delete a rule, a test must fail.
4. **Money is never a floating-point number.** Amounts are `bigint`, in the
   smallest unit of the asset. Only the text for people shows ada.
5. **Everything is in simple English:** names, comments, docs and commits.

## SOLID, in this project

| Principle | What it means here |
|-----------|--------------------|
| **S**ingle responsibility | One module, one job. `terms.ts` checks terms, `deposit.ts` reads deposits, and `quincena.ts` builds transactions. |
| **O**pen/closed | We add, we do not edit. The fee and the dates are parameters of the contract. A new command is a new entry in `COMMANDS`. |
| **L**iskov substitution | Any Mesh provider works in `core/`: a local devnet or a public network. `core/` never asks which one it has. |
| **I**nterface segregation | Ask only for what you need. `DepositReader` only reads the chain, so a contractor can check a deposit without a wallet. |
| **D**ependency inversion | `core/` receives the provider, the network and the wallet. It never creates them. |

## Structure

```
on-chain/
  lib/deposit.ak                     the rules of a deposit
  validators/deposit_certificate.ak  the minting policy that applies them
off-chain/src/
  core/     the protocol. It also runs in a browser
  provider/ how we reach the chain, from Node.js or a browser
  node/     configuration, files and connection
  cli/      the terminal commands
  testing/  shared test data
frontend/src/
  chain/    reads the chain, and sends transactions
  wallet/   the wallets of the browser (CIP-30)
  pages/    one file for each screen
  components/  the pieces that the screens share
  text/     money and dates, for people
spec/       what the protocol does, and why it is safe
```

Dependencies go one way: `cli` → `node` → `provider` and `core`. ESLint rejects
the opposite. `frontend/` uses `core` and `provider`, never `node` or `cli`.

## Style

- **Aiken:** `aiken fmt`.
- **TypeScript:** Prettier for the format, and ESLint with the strict rules of
  typescript-eslint. Functions have at most 60 lines and 4 parameters.
- **Comments** say why, not what. If a comment explains what the code does,
  use better names instead.
- **Errors** say what happened, in words that a user understands.
- **Tests** are next to the code. The name of a test is a sentence.
- **Commits** are small and follow
  [Conventional Commits](https://www.conventionalcommits.org).

## Safety

- Never commit a seed phrase or an API key. They go in the `.env.local` of each
  folder, which git ignores. A seed phrase never goes in `frontend/`.
- If you change a contract, change [its specification](spec/quincena.md) in the
  same commit.
- Pin the versions of contracts-library, and update the Aiken package and the
  npm package together.
