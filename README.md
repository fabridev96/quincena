# Quincena

**Guaranteed pay for remote contractors, on Cardano.**

When you work for a client in another country and they do not pay, there is little that you can do. Quincena changes the order: **the client locks the pay before the work starts.** The contractor earns it little by little, and withdraws it at any time. The client cannot take it back during the period, and neither can we.

In Latin America, a *quincena* is the pay that people get every fifteen days.

**Team:** Fabrizio Barreto ([@fabridev96](https://github.com/fabridev96)). Made for the Cardano DevX Hackathon, December 2026.

## How it works

```mermaid
sequenceDiagram
    actor Client
    participant Quincena
    actor Contractor
    Client->>Quincena: Lock the pay of the whole period
    Note over Quincena: Our contract checks the deposit<br/>and mints a certificate
    Contractor->>Quincena: Check the certificate, then start to work
    Quincena->>Contractor: Withdraw what is earned, at any time
    Quincena->>Client: Recover what is left, after the recovery date
```

Quincena is built on the **linear vesting** contract of IOG's [contracts-library](https://github.com/input-output-hk/contracts-library), which we did not modify. It releases the money little by little, but it does not run when the money comes in. So it cannot reject a bad deposit: with wrong dates, for example, the money can be locked forever.

We closed that gap with our own contract, the **deposit certificate**. It is a token that exists only if the deposit followed [11 rules](spec/quincena.md): the full amount, dates that work, and time to withdraw. So the contractor only checks that the terms are the ones they agreed. The contract already checked the rest.

The certificate moves with the money, so it also works as a **proof of pay**. The app follows it to list every payment, and the contractor can show that list to a landlord or a bank.

## Try it

You need [Node.js](https://nodejs.org) 22 or newer, [just](https://just.systems) and [Aiken](https://aiken-lang.org) 1.1.24. The app runs on **preprod**, a Cardano test network.

1. Create a free *Cardano Blockfrost* port for preprod at [demeter.run](https://demeter.run). A `preprod` key of [Blockfrost](https://blockfrost.io) works too.
2. Copy the example, and write your key in the copy:

   ```bash
   cp frontend/.env.example frontend/.env.local
   ```

3. Open the app, and go to the address that it prints:

   ```bash
   just frontend
   ```

**Without a wallet,** check this certificate, in "I get paid". It is a real deposit that already ended:

```
ee81accba67c7c4ce570b50167d8853f80c61b3f0d19e24bee6cde6bf2c6bea0
```

**With a wallet,** like [Lace](https://www.lace.io) or [Eternl](https://eternl.io), change it to preprod and get test ada from the [faucet](https://docs.cardano.org/cardano-testnets/tools/faucet). Then:

1. Make a deposit of 10 minutes. To try it alone, press **Use my own address, to test alone**.
2. Open the link of the deposit, as the contractor would. It starts in 3 minutes.
3. Withdraw while the money grows.
4. Five minutes after the end, recover what is left.

## Deployed on preprod

| Contract | Where it is |
|----------|-------------|
| **Deposit certificate**<br>Our minting policy | Policy ID:<br>`c08be610374180578be0391101058bee6e7ce70cd1fe43847dd3cfa3` |
| **Linear vesting**<br>Holds the money (contracts-library) | Script hash:<br>`22de5b9b3db7c2e9f7cef943d5c8a6e667193114328c9676276a8bb1`<br>Script address:<br>`addr_test1wq3dukum8kmu960hemu584wg5mnxwxf3zsege9nkya4ghvg0mmkaq` |
| **Settings**<br>Can pause new deposits (contracts-library) | Policy ID and script hash:<br>`3704b71f9208e25711c03072099499b175030793f1dd2288c10c66a3`<br>Script address:<br>`addr_test1wqmsfdcljgywy4c3cqc8yzv5nxch2qc8j0ca6g5gcyxxdgcdq4e0f` |

The 1% fee goes to the treasury, a normal address: `addr_test1vpypu6ex6nd5raef4rrjvu8qw9lyq373ddn4s7jrjf5848cfnvcr0`.

It was launched in transaction [`12a4f888…`](https://preprod.cardanoscan.io/transaction/12a4f888161289782e622bf298bacf512eb3011524a4eefa235fff8284d701cf), with [these parameters](off-chain/deployments/preprod.json). On preprod, the contractor has at least 5 minutes to withdraw after the end, so you can see the whole story quickly. The default for real use is 60 days.

This is the whole life of one deposit, made from the app:

| What happened | Amount | Transaction |
|---------------|--------|-------------|
| The client locked the pay | 60 ada | [`31a12018…`](https://preprod.cardanoscan.io/transaction/31a120181c95c803db90ecce2c391c7faf4dc27f86a2e0bb48e45ea665822168) |
| The contractor withdrew | 2.6 ada | [`a354eaa7…`](https://preprod.cardanoscan.io/transaction/a354eaa7c711bd62665b26e3ab4c166aa7eeea285ce7591eb19c5c8e503e4bbe) |
| The client recovered what was left | 57.4 ada | [`4372f83c…`](https://preprod.cardanoscan.io/transaction/4372f83cd4787b48c9b35feff84410ac063cbd64dff1d9ae66afee3529a7494b) |

## Security

The rules are in the contracts, not in the app. Our tests attack the contracts directly, without the checks of the app.

| Attack | What stops it |
|--------|---------------|
| The client locks less than the deposit says, or uses dates that trap the money | There is no certificate, so the app says "Do not start to work" |
| The client takes the money back during the work | The vesting contract, until the recovery date |
| The contractor takes the money before earning it | The vesting contract reads the time, and the network checks that time |
| Somebody makes a fake certificate | Only our contract can mint one, and its name is a hash of the terms |
| Somebody reuses an old certificate | The hash does not match the new terms |
| We try to take the money | We can pause new deposits. We cannot touch the ones that exist |

**Know the limits.** There is no judge for bad work: the client can lose, at most, the pay of one period. And nothing here is audited: contracts-library is a preview, and so is Quincena. All the limits are in [the specification](spec/quincena.md#known-limits).

## Run the tests

```bash
npm install -g @bloxbean/yaci-devkit@0.12   # the local Cardano network
just build
CARDANO_INIT_REQUIRE_DEVNET=1 just test
```

There are 63 tests for the contract and 106 for the TypeScript code. Twelve of them run the whole story on a local Cardano network. Without that variable, `just test` skips them if Yaci DevKit is not installed.

The first time, Yaci DevKit downloads a Cardano node. If that is slow and the test gives up, run `yaci-devkit up --enable-yaci-store` once, wait until it is ready, stop it with Ctrl+C, and try again.

## The code

| Folder | What is there |
|--------|---------------|
| [`on-chain/`](on-chain) | Our contract and its tests (Aiken) |
| [`off-chain/`](off-chain) | The protocol and the console commands (TypeScript, MeshJS) |
| [`frontend/`](frontend) | The web app (React) |
| [`spec/`](spec/quincena.md) | What the contracts promise, rule by rule |
| [`devnet/`](devnet) | The local network for the tests (Yaci DevKit) |

All of it was written during the hackathon. It starts from the template of [cardano-init](https://github.com/input-output-hk/cardano-init), in the first commit, and it uses contracts-library as a dependency.

Everything also works from the console. Put a Demeter key and a test wallet in `off-chain/.env.local`, as in [its example](off-chain/.env.example):

```bash
just -f off-chain/Justfile deposit <contractor-address> <ada> <starts-in-minutes> <length-minutes>
just -f off-chain/Justfile show <certificate>
just -f off-chain/Justfile claim <certificate>    # the contractor
just -f off-chain/Justfile recover <certificate>  # the client, after the recovery date
```

To change the code, read [`CONTRIBUTING.md`](CONTRIBUTING.md) first. The network is in [`.env`](.env).
