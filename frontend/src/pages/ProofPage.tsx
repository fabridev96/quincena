import type { DepositHistory } from "quincena-off-chain";
import type { ReactNode } from "react";

import { useHistory } from "../chain/useHistory";
import { CopyButton } from "../components/CopyButton";
import { Fact, Facts } from "../components/Facts";
import { Payments } from "../components/Payments";
import { Problems } from "../components/Problems";
import { depositPath, linkTo, proofPath } from "../routes";
import { payText } from "../text/money";
import { dateText } from "../text/time";

// What a contractor shows to prove their income: to rent a home, for a visa…

/** What the contractor really got. */
function incomeOf({ payments }: DepositHistory): bigint {
  return payments
    .filter(({ to }) => to === "contractor")
    .reduce((sum, { quantity }) => sum + quantity, 0n);
}

/** Anyone can pay themselves from their own wallet. Say it. */
function selfPaid({ deposit }: DepositHistory): string[] {
  const { beneficiary, locker } = deposit.datum;
  if (beneficiary.hash !== locker.hash) return [];
  return [
    "The client and the contractor are the same wallet. This does not prove an income.",
  ];
}

function Parties({ history }: { history: DepositHistory }): ReactNode {
  const { deposit, isClosed } = history;
  const { datum, payment, certificate } = deposit;
  return (
    <Facts>
      <Fact name="Agreed pay">{payText(deposit, payment.total)}</Fact>
      <Fact name="Work">
        {dateText(datum.startTime)} to {dateText(datum.endTime)}
      </Fact>
      <Fact name="Status">
        {isClosed ? "Closed: all the money is out" : "Open: the pay is still running"}
      </Fact>
      <Fact name="Contractor, key hash">
        <span className="code">{datum.beneficiary.hash}</span>
      </Fact>
      <Fact name="Client, key hash">
        <span className="code">{datum.locker.hash}</span>
      </Fact>
      <Fact name="Certificate">
        <a href={depositPath(certificate)} className="code">
          {certificate}
        </a>
      </Fact>
    </Facts>
  );
}

function Proof({ history }: { history: DepositHistory }): ReactNode {
  const { deposit } = history;
  return (
    <main className="page">
      <div className="stack-s">
        <h1>Proof of pay</h1>
        <p className="lead">
          The contractor received <strong>{payText(deposit, incomeOf(history))}</strong>{" "}
          for work between {dateText(deposit.datum.startTime)} and{" "}
          {dateText(deposit.datum.endTime)}.
        </p>
      </div>
      <Problems problems={selfPaid(history)} />
      <section className="stack-s">
        <h2>Payments</h2>
        <Payments history={history} />
      </section>
      <section className="stack-s">
        <h2>Details</h2>
        <Parties history={history} />
      </section>
      <p className="soft">
        We read all of this from the Cardano blockchain just now. Nobody can change it,
        and anyone can check it there. It does not say who owns each wallet.
      </p>
      <div className="buttons no-print">
        <button type="button" className="button" onClick={() => window.print()}>
          Print, or save as PDF
        </button>
        <CopyButton
          className="button-outline"
          text={linkTo(proofPath(deposit.certificate))}
        >
          Copy link to this page
        </CopyButton>
      </div>
    </main>
  );
}

const MESSAGES = {
  loading: "Reading the payments…",
  unreachable:
    "We cannot read the network. Check your connection, and reload this page.",
  missing: "There was never a deposit with this certificate.",
};

/** The payments of one deposit, in a page to print or to share. */
export function ProofPage({ certificate }: { certificate: string }): ReactNode {
  const state = useHistory(certificate);
  if (state.status === "found") return <Proof history={state.history} />;
  return (
    <main className="page">
      <p role="status" className="lead">
        {MESSAGES[state.status]}
      </p>
    </main>
  );
}
