import { type Deposit } from "quincena-off-chain";
import type { ReactNode } from "react";

import { TransactionButton } from "../components/TransactionButton";
import { liveAdaText, payText, paysAda } from "../text/money";
import { dateText } from "../text/time";
import type { DepositView } from "./OpenDeposit";

const IN_WALLET = "Done. The money is in your wallet.";

type PanelProps = { view: DepositView };

type AmountProps = {
  title: string;
  deposit: Deposit;
  quantity: bigint;
  /** How many decimals to show. An amount that grows needs more. */
  decimals: number;
  children?: ReactNode;
};

/** A large amount of money, and what to do with it. */
function AmountPanel(props: AmountProps): ReactNode {
  const { title, deposit, quantity, decimals, children } = props;
  return (
    <div className="panel">
      <div className="stack-s">
        <h1 className="panel-title">{title}</h1>
        <p className="amount">
          {paysAda(deposit) ? (
            <>
              {liveAdaText(quantity, decimals)} <small>ada</small>
            </>
          ) : (
            payText(deposit, quantity)
          )}
        </p>
      </div>
      {children}
    </div>
  );
}

/** For the contractor. */
export function WithdrawPanel({ view }: PanelProps): ReactNode {
  const { deposit, balance, phase, onDone } = view;
  return (
    <AmountPanel
      title="You can withdraw now"
      deposit={deposit}
      quantity={balance.claimable}
      decimals={phase === "working" ? 4 : 2}
    >
      <TransactionButton
        label="Withdraw everything I earned"
        build={(quincena) => quincena.claim(deposit)}
        onDone={() => onDone(IN_WALLET)}
      />
    </AmountPanel>
  );
}

/** For the client, after the recovery date. */
export function RecoverPanel({ view }: PanelProps): ReactNode {
  const { deposit, balance, onDone } = view;
  return (
    <AmountPanel
      title="You can recover"
      deposit={deposit}
      quantity={balance.total - balance.claimed}
      decimals={2}
    >
      <TransactionButton
        label="Recover what is left"
        build={(quincena) => quincena.recover(deposit)}
        onDone={() => onDone(IN_WALLET)}
      />
    </AmountPanel>
  );
}

/** For everybody else, and for the client during the work. */
export function EarnedPanel({ view }: PanelProps): ReactNode {
  const { deposit, balance, phase, roles } = view;
  return (
    <AmountPanel
      title="The contractor earned"
      deposit={deposit}
      quantity={balance.earned}
      decimals={phase === "working" ? 4 : 2}
    >
      <p className="soft panel-note">
        {roles.client
          ? `You can recover what is left from ${dateText(deposit.datum.recoveryTime)}.`
          : "Are you the contractor? Connect your wallet to withdraw."}
      </p>
    </AmountPanel>
  );
}
