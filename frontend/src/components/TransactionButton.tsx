import type { BuiltTx, Quincena } from "quincena-off-chain";
import type { ReactNode } from "react";

import { type TransactionStep, useTransaction } from "../chain/useTransaction";
import { useWallet } from "../wallet/wallet";
import { Problems } from "./Problems";

const STATUS: Record<TransactionStep, string | null> = {
  idle: null,
  preparing: "Preparing the transaction…",
  signing: "Check your wallet, and sign there.",
  sending: "Sent. The network needs one or two minutes…",
  done: "Done.",
};

type TransactionButtonProps = {
  label: string;
  /** Makes the transaction. It can throw, with the reason. */
  build: (quincena: Quincena) => Promise<BuiltTx>;
  /** It runs when the transaction is on chain. */
  onDone: () => void;
};

/** Sends a transaction, and says how it goes. */
export function TransactionButton(props: TransactionButtonProps): ReactNode {
  const { step, problems, send } = useTransaction();
  const { wallet } = useWallet();
  if (wallet === null) {
    return <p className="soft">Connect your wallet first, at the top of this page.</p>;
  }
  const run = async () => {
    if (await send(props.build)) props.onDone();
  };
  return (
    <div className="stack-s">
      <button
        type="button"
        className="button"
        disabled={step !== "idle"}
        onClick={() => void run()}
      >
        {props.label}
      </button>
      <p role="status" className="status">
        {STATUS[step]}
      </p>
      <Problems problems={problems} />
    </div>
  );
}
