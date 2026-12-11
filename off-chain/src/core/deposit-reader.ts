import type { IFetcher, UTxO } from "@meshsdk/core";
import { vestingScriptAddress } from "@contracts-library/meshjs";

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

  /** The open deposit with this certificate. Throws if there is none. */
  async find(certificate: string): Promise<Deposit> {
    const unit = this.scope.policyId + certificate;
    const utxos = await this.fetcher.fetchAddressUTxOs(this.address, unit);
    const [deposit] = this.certified(utxos);
    if (deposit === undefined) {
      throw new Error(`No open deposit with certificate ${certificate}`);
    }
    return deposit;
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
