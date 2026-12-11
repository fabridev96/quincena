import type { ReactNode } from "react";

/** What to do when there is no API key. */
export function SetupPage(): ReactNode {
  return (
    <main className="page">
      <div className="stack-s">
        <h1>One step left</h1>
        <p className="lead">
          Quincena reads the Cardano preprod network through Demeter, and it needs your
          own API key.
        </p>
      </div>
      <ol className="stack-s">
        <li>
          Get a free key for a <strong>Cardano Blockfrost</strong> port on preprod, at{" "}
          <a href="https://demeter.run">demeter.run</a>.
        </li>
        <li>
          Copy <code>frontend/.env.example</code> to <code>frontend/.env.local</code>,
          and write the key there.
        </li>
        <li>
          Run <code>just frontend</code> again.
        </li>
      </ol>
    </main>
  );
}
