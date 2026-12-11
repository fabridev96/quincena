import {
  certificatePolicy,
  type ChainProvider,
  createProvider,
  DepositReader,
  type DepositScope,
  HistoryReader,
  type ProviderConfig,
} from "quincena-off-chain";
import { createContext, useContext } from "react";

import { DEPLOYMENT, NETWORK_ID } from "./config";

/** What the app needs to read the chain. */
export type Chain = {
  provider: ChainProvider;
  deposits: DepositReader;
  history: HistoryReader;
};

export function connectToChain(config: ProviderConfig): Chain {
  const provider = createProvider(config);
  const { policyId } = certificatePolicy(DEPLOYMENT);
  const scope: DepositScope = { policyId, networkId: NETWORK_ID };
  return {
    provider,
    deposits: new DepositReader(provider, scope),
    history: new HistoryReader(provider, scope),
  };
}

export const ChainContext = createContext<Chain | null>(null);

export function useChain(): Chain {
  const chain = useContext(ChainContext);
  if (chain === null) throw new Error("There is no chain in this part of the app");
  return chain;
}
