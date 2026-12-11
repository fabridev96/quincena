import { type BuiltTx, Quincena, waitForTx } from "quincena-off-chain";
import { useState } from "react";

import { useWallet } from "../wallet/wallet";
import { useChain } from "./chain";
import { DEPLOYMENT, NETWORK } from "./config";
import { problemsOf } from "./problems";

/** Where a transaction is on its way to the chain. */
export type TransactionStep = "idle" | "preparing" | "signing" | "sending" | "done";

export type Transaction = {
  step: TransactionStep;
  /** Why the last try failed. Empty if it did not. */
  problems: readonly string[];
  /** Build, sign and send. Resolves to whether it is on chain. */
  send: (build: (quincena: Quincena) => Promise<BuiltTx>) => Promise<boolean>;
};

/** Sends transactions from the connected wallet, one at a time. */
export function useTransaction(): Transaction {
  const { provider } = useChain();
  const { wallet } = useWallet();
  const [step, setStep] = useState<TransactionStep>("idle");
  const [problems, setProblems] = useState<readonly string[]>([]);

  const send: Transaction["send"] = async (build) => {
    if (wallet === null) return false;
    setProblems([]);
    try {
      setStep("preparing");
      const quincena = new Quincena({
        provider,
        network: NETWORK,
        wallet: wallet.api,
        deployment: DEPLOYMENT,
      });
      const built = await build(quincena);
      setStep("signing");
      await built.sign();
      setStep("sending");
      await built.submit();
      await waitForTx(provider, built.txHash);
      setStep("done");
      return true;
    } catch (error) {
      setProblems(problemsOf(error));
      setStep("idle");
      return false;
    }
  };
  return { step, problems, send };
}
