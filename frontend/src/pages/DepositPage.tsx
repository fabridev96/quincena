import type { Deposit } from "quincena-off-chain";
import { type ReactNode, useState } from "react";

import { useDeposit } from "../chain/useDeposit";
import { useHistory } from "../chain/useHistory";
import { CheckItem, CheckList } from "../components/CheckList";
import { Payments } from "../components/Payments";
import { HOME, proofPath } from "../routes";
import { OpenDeposit } from "./OpenDeposit";

function Loading(): ReactNode {
  return (
    <main className="page">
      <p role="status" className="lead">
        Reading the deposit…
      </p>
    </main>
  );
}

function Unreachable({ onRetry }: { onRetry: () => void }): ReactNode {
  return (
    <main className="page">
      <div className="stack-s">
        <h1>We cannot read the network</h1>
        <p className="lead">
          So we do not know if this deposit is safe. Check your connection, and the API
          key in frontend/.env.local.
        </p>
      </div>
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </main>
  );
}

function Missing(): ReactNode {
  return (
    <main className="page">
      <div className="stack-s">
        <h1 className="bad">Do not start to work yet</h1>
        <p className="lead">We found no open deposit with this certificate.</p>
      </div>
      <section className="stack">
        <h2>What can be wrong</h2>
        <CheckList>
          <CheckItem kind="bad" title="The deposit does not exist">
            Ask the client to make it, or wait one minute if they just did.
          </CheckItem>
          <CheckItem kind="bad" title="The certificate has a typing error">
            Ask the client to send you the link again.
          </CheckItem>
        </CheckList>
        <a href={HOME} className="button">
          Check another certificate
        </a>
      </section>
    </main>
  );
}

type PastProps = {
  certificate: string;
  /** What the user just did. */
  message: string | null;
};

/** A deposit that holds no money. Did it close, or was there never one? */
function PastDeposit({ certificate, message }: PastProps): ReactNode {
  const state = useHistory(certificate);
  if (state.status === "loading") return <Loading />;
  if (state.status !== "found") return <Missing />;
  return (
    <main className="page">
      <div className="stack-s">
        <h1>This deposit is closed</h1>
        <p className="lead">All its money was withdrawn or recovered.</p>
      </div>
      {message !== null && (
        <p role="status" className="success">
          {message}
        </p>
      )}
      <section className="stack-s">
        <h2>Where the money went</h2>
        <Payments history={state.history} />
      </section>
      <div className="buttons">
        <a href={proofPath(certificate)} className="button">
          Get the proof of pay
        </a>
        <a href={HOME} className="button-outline">
          Go to the home page
        </a>
      </div>
    </main>
  );
}

/** Changes every time that somebody takes money from the deposit. */
const versionOf = ({ utxo }: Deposit): string =>
  `${utxo.input.txHash}#${utxo.input.outputIndex}`;

/** One deposit, for anyone who has its certificate. */
export function DepositPage({ certificate }: { certificate: string }): ReactNode {
  const { state, refresh } = useDeposit(certificate);
  const [message, setMessage] = useState<string | null>(null);

  switch (state.status) {
    case "loading":
      return <Loading />;
    case "unreachable":
      return <Unreachable onRetry={refresh} />;
    case "missing":
    case "closed":
      return <PastDeposit certificate={certificate} message={message} />;
    case "open":
      return (
        <OpenDeposit
          key={versionOf(state.deposit)}
          deposit={state.deposit}
          message={message}
          onDone={(text) => {
            setMessage(text);
            refresh();
          }}
        />
      );
  }
}
