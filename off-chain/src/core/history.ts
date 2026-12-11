import { type IFetcher, mConStr1, resolveDataHash } from "@meshsdk/core";

import { quantityOf, unitOf } from "./assets.js";
import { isNotFound } from "./chain.js";
import { type Deposit, type DepositScope, readDeposit } from "./deposit.js";

/** One time that money left a deposit. */
export type Payment = {
  txHash: string;
  /** POSIX ms. */
  time: number;
  quantity: bigint;
  /** "client" is a recovery of what the contractor did not claim. */
  to: "contractor" | "client";
};

/** Everything that happened to a deposit. */
export type DepositHistory = {
  /** The deposit as the client made it. Its UTxO can be spent already. */
  deposit: Deposit;
  /** POSIX ms. */
  lockedAt: number;
  /** In order. Together they are never more than the pay of the deposit. */
  payments: Payment[];
  /** Whether all the money is out. */
  isClosed: boolean;
};

// The answers of a Blockfrost-compatible API that we read.
type AssetTransaction = { tx_hash: string; block_time: number };
type Redeemer = { redeemer_data_hash: string };

const PAGE_SIZE = 100;
const MS = 1_000;

/** The redeemer that takes the money back, in the vesting contract. */
const CANCEL = mConStr1([]);

const heldBy = ({ utxo, payment }: Deposit): bigint =>
  quantityOf(utxo, unitOf(payment));

const leastOf = (a: bigint, b: bigint): bigint => (a < b ? a : b);

/**
 * Reads the past of a deposit, also after it closes: the certificate moves in
 * each of its transactions, so its trail is the history of the deposit.
 */
export class HistoryReader {
  private readonly fetcher: IFetcher;
  private readonly scope: DepositScope;

  constructor(fetcher: IFetcher, scope: DepositScope) {
    this.fetcher = fetcher;
    this.scope = scope;
  }

  /** The history of a certificate, or null if there never was one. */
  async read(certificate: string): Promise<DepositHistory | null> {
    const [first, ...later] = await this.transactionsOf(certificate);
    if (first === undefined) return null;
    const deposit = await this.depositIn(first.tx_hash, certificate);
    if (deposit === null) return null;

    const payments: Payment[] = [];
    let held = heldBy(deposit);
    let isClosed = false;
    for (const { tx_hash: txHash, block_time: time } of later) {
      const next = await this.depositIn(txHash, certificate);
      isClosed = next === null;
      // A deposit never grows: what somebody adds to it is not pay.
      const left = next === null ? 0n : leastOf(heldBy(next), held);
      const to = isClosed && (await this.isRecovery(txHash)) ? "client" : "contractor";
      if (left < held) {
        payments.push({ txHash, time: time * MS, quantity: held - left, to });
      }
      held = left;
      // From here on, the certificate is a souvenir: it can move anywhere.
      if (isClosed) break;
    }
    return { deposit, lockedAt: first.block_time * MS, payments, isClosed };
  }

  /** The transactions that moved a certificate, in order. */
  private async transactionsOf(certificate: string): Promise<AssetTransaction[]> {
    const path = `assets/${this.scope.policyId}${certificate}/transactions`;
    const all: AssetTransaction[] = [];
    try {
      for (let page = 1; all.length === (page - 1) * PAGE_SIZE; page++) {
        const query = `order=asc&count=${PAGE_SIZE}&page=${page}`;
        const found = (await this.fetcher.get(
          `${path}?${query}`,
        )) as AssetTransaction[];
        if (found.length === 0) break;
        all.push(...found);
      }
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
    return all;
  }

  /** The deposit in the outputs of a transaction, or null if it has none. */
  private async depositIn(
    txHash: string,
    certificate: string,
  ): Promise<Deposit | null> {
    for (const utxo of await this.fetcher.fetchUTxOs(txHash)) {
      try {
        const deposit = readDeposit(utxo, this.scope);
        if (deposit.certificate === certificate) return deposit;
      } catch {
        // Another output of the transaction, like the change.
      }
    }
    return null;
  }

  /** Whether a transaction took the money back. */
  private async isRecovery(txHash: string): Promise<boolean> {
    const redeemers = (await this.fetcher.get(`txs/${txHash}/redeemers`)) as Redeemer[];
    const cancel = resolveDataHash(CANCEL, "Mesh");
    return redeemers.some((each) => each.redeemer_data_hash === cancel);
  }
}
