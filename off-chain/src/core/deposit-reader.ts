import type { IFetcher, UTxO } from "@meshsdk/core";
import { vestingScriptAddress } from "@contracts-library/meshjs";

import { chainTime } from "./chain.js";
import { type Deposit, type DepositScope, readDeposit } from "./deposit.js";

/**
 * Finds certified deposits. It only reads the chain, so a contractor can check
 * a deposit without connecting a wallet.
 */
export class DepositReader {
  private readonly fetcher: IFetcher;
  private readonly scope: DepositScope;
  private readonly address: string;

  constructor(fetcher: IFetcher, scope: DepositScope) {
    this.fetcher = fetcher;
    this.scope = scope;
    this.address = vestingScriptAddress(scope.networkId);
  }

  /** Every open deposit. */
  async list(): Promise<Deposit[]> {
    return this.certified(await this.fetcher.fetchAddressUTxOs(this.address));
  }

  /**
   * The open deposit with this certificate, or null if there is none. Throws if
   * the chain cannot be read.
   */
  async find(certificate: string): Promise<Deposit | null> {
    const unit = this.scope.policyId + certificate;
    const utxos = await this.fetcher.fetchAddressUTxOs(this.address, unit);
    // Mesh answers with an empty list when the request fails. That is not the
    // same as "there is no deposit", so make sure that the provider works.
    if (utxos.length === 0) await chainTime(this.fetcher);
    return this.certified(utxos)[0] ?? null;
  }

  /** Anyone can send anything to the vesting address: keep the valid deposits. */
  private certified(utxos: UTxO[]): Deposit[] {
    return utxos.flatMap((utxo) => {
      try {
        return [readDeposit(utxo, this.scope)];
      } catch {
        return [];
      }
    });
  }
}
