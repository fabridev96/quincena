import {
  type Balance,
  balanceOf,
  type Deposit,
  type Phase,
  phaseOf,
  type Roles,
  rolesOf,
} from "quincena-off-chain";
import type { ReactNode } from "react";

import { useNow } from "../chain/useNow";
import { DepositStrip } from "../components/DepositStrip";
import { Terms } from "../components/Terms";
import { NEW_DEPOSIT, proofPath } from "../routes";
import { paysAda } from "../text/money";
import { dateText, durationText } from "../text/time";
import { useWallet } from "../wallet/wallet";
import { AgreedTerms, Guarantees } from "./CheckDeposit";
import { EarnedPanel, RecoverPanel, WithdrawPanel } from "./MoneyPanels";

type OpenDepositProps = {
  deposit: Deposit;
  /** What the user just did. */
  message: string | null;
  /** It runs after the user takes money, with what to tell them. */
  onDone: (message: string) => void;
};

/** Everything that the page knows about the deposit at this moment. */
export type DepositView = OpenDepositProps & {
  now: number;
  phase: Phase;
  roles: Roles;
  balance: Balance;
};

function Heading({ view }: { view: DepositView }): ReactNode {
  const { phase, roles, deposit } = view;
  if (phase === "upcoming") {
    return (
      <div className="stack-s">
        <h1>
          {paysAda(deposit) ? "This deposit is safe" : "This deposit does not pay ada"}
        </h1>
        <p className="lead">
          If the terms below are what you agreed, you can start to work on{" "}
          {dateText(deposit.datum.startTime)}.
        </p>
      </div>
    );
  }
  const canRecover = roles.client && phase === "recoverable";
  return (
    <>
      {roles.contractor && <WithdrawPanel view={view} />}
      {canRecover && <RecoverPanel view={view} />}
      {!roles.contractor && !canRecover && <EarnedPanel view={view} />}
    </>
  );
}

/** A contractor must notice a pay that is not ada: the token can be worth nothing. */
function TokenWarning({ deposit }: { deposit: Deposit }): ReactNode {
  if (paysAda(deposit)) return null;
  const { policyId, assetName } = deposit.payment;
  return (
    <div role="alert" className="problems">
      <p>
        <strong>Be careful.</strong> It pays the token below, which can be worth
        nothing. Do not start to work unless it is what you agreed.
      </p>
      <p className="code">{policyId + assetName}</p>
    </div>
  );
}

function GoodToKnow({ view }: { view: DepositView }): ReactNode {
  const { phase, roles, deposit, now } = view;
  const { startTime, recoveryTime } = deposit.datum;
  if (phase === "upcoming") {
    return <p className="soft">The work starts in {durationText(startTime - now)}.</p>;
  }
  if (phase === "recoverable" && roles.contractor) {
    return (
      <p className="bad">The client can take this money now. Withdraw it today.</p>
    );
  }
  return (
    <p className="soft">
      {roles.contractor
        ? "You can withdraw as many times as you want. The network counts the time up to its last block, so you may get a little less than you see."
        : "The contractor can withdraw as many times as they want."}{" "}
      After <strong>{dateText(recoveryTime)}</strong>, the client can recover what is
      left.
    </p>
  );
}

function NextDeposit(): ReactNode {
  return (
    <section className="stack-s">
      <h2>Work together again?</h2>
      <p className="soft">
        Deposit the next period before it starts, so the contractor knows the pay is
        there.
      </p>
      <a href={NEW_DEPOSIT}>Make the next deposit</a>
    </section>
  );
}

function Details({ view }: { view: DepositView }): ReactNode {
  const { deposit, roles, phase } = view;
  if (phase === "upcoming") {
    return (
      <div className="columns">
        <Guarantees deposit={deposit} />
        <AgreedTerms deposit={deposit} roles={roles} />
      </div>
    );
  }
  return (
    <div className="columns">
      <section className="column stack-s">
        <h2>The terms</h2>
        <Terms deposit={deposit} recoveryName="Client can recover from" />
      </section>
      <div className="column stack">
        <section className="stack-s">
          <h2>Good to know</h2>
          <GoodToKnow view={view} />
          {view.balance.claimed > 0n && (
            <a href={proofPath(deposit.certificate)}>Get the proof of pay</a>
          )}
        </section>
        {roles.client && <NextDeposit />}
      </div>
    </div>
  );
}

/** A deposit that holds money. What it shows depends on the date and the wallet. */
export function OpenDeposit(props: OpenDepositProps): ReactNode {
  const { deposit, message } = props;
  const now = useNow();
  const { wallet } = useWallet();
  const view: DepositView = {
    ...props,
    now,
    phase: phaseOf(deposit.datum, now),
    roles: rolesOf(deposit.datum, wallet?.keys ?? new Set()),
    balance: balanceOf(deposit, now),
  };
  return (
    <main className="page">
      <Heading view={view} />
      <TokenWarning deposit={deposit} />
      {message !== null && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      {view.phase === "upcoming" && <Details view={view} />}
      <div className="stack-s">
        <DepositStrip deposit={deposit} balance={view.balance} />
        {view.phase === "upcoming" && <GoodToKnow view={view} />}
      </div>
      {view.phase !== "upcoming" && <Details view={view} />}
    </main>
  );
}
