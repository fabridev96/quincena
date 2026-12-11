import { type Deposit, rolesOf } from "quincena-off-chain";
import { type ReactNode, type SubmitEvent, useState } from "react";

import { useMyDeposits } from "../chain/useMyDeposits";
import { Field } from "../components/Field";
import { PayStrip, StripLegend } from "../components/PayStrip";
import { Problems } from "../components/Problems";
import { certificateIn, depositPath, NEW_DEPOSIT } from "../routes";
import { payText } from "../text/money";
import { dateText } from "../text/time";
import { useWallet } from "../wallet/wallet";

const EXAMPLE = { count: 15, claimed: 5 / 15, earned: 8.4 / 15 };

function Intro(): ReactNode {
  return (
    <div className="stack">
      <h1 className="hero">Your pay is locked before you start.</h1>
      <p className="lead">
        The client locks the pay of the whole period. You earn it day by day, and you
        withdraw it any time. The client cannot stop it.
      </p>
    </div>
  );
}

function Example(): ReactNode {
  return (
    <figure className="stack-s">
      <PayStrip {...EXAMPLE} />
      <figcaption className="stack-s">
        <StripLegend
          withdrawn="Withdrawn"
          ready="Earned, ready to withdraw"
          locked="Locked, not earned yet"
        />
        <span className="hint">Example: 1,500 ada for 15 days of work.</span>
      </figcaption>
    </figure>
  );
}

function DepositRow({ deposit }: { deposit: Deposit }): ReactNode {
  const { wallet } = useWallet();
  const { datum, payment, certificate } = deposit;
  const { contractor } = rolesOf(datum, wallet?.keys ?? new Set());
  return (
    <li>
      <a href={depositPath(certificate)} className="row">
        <strong>{payText(deposit, payment.total)}</strong>
        <span>{contractor ? "You are the contractor" : "You are the client"}</span>
        <span className="soft">
          {dateText(datum.startTime)} to {dateText(datum.endTime)}
        </span>
      </a>
    </li>
  );
}

/** The deposits of the connected wallet. */
function MyDeposits(): ReactNode {
  const deposits = useMyDeposits();
  if (deposits === null || deposits.length === 0) return null;
  return (
    <section className="stack-s">
      <h2>Your deposits</h2>
      <ul className="plain-list">
        {deposits.map((deposit) => (
          <DepositRow key={deposit.certificate} deposit={deposit} />
        ))}
      </ul>
    </section>
  );
}

function CheckForm(): ReactNode {
  const [text, setText] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  const check = (event: SubmitEvent) => {
    event.preventDefault();
    const certificate = certificateIn(text);
    if (certificate === null) {
      setProblems(["This is not a certificate. Ask the client for the link."]);
    } else {
      window.location.hash = depositPath(certificate);
    }
  };
  return (
    <form className="stack-s" onSubmit={check}>
      <Field
        label="Certificate, or link to the deposit"
        placeholder="Paste it here"
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={setText}
      />
      <Problems problems={problems} />
      <button type="submit" className="button">
        Check it
      </button>
    </form>
  );
}

export function HomePage(): ReactNode {
  return (
    <main className="page">
      <Intro />
      <Example />
      <MyDeposits />
      <div className="columns ruled">
        <section className="column stack-s">
          <h2>I pay a contractor</h2>
          <p className="soft">
            Lock the pay now. After the recovery date, you can take what was not
            withdrawn.
          </p>
          <a href={NEW_DEPOSIT} className="button">
            Make a deposit
          </a>
        </section>
        <section className="column stack-s">
          <h2>I get paid</h2>
          <p className="soft">
            Check the deposit before you start to work. You do not need a wallet.
          </p>
          <CheckForm />
        </section>
      </div>
    </main>
  );
}
