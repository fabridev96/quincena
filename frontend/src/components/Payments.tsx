import type { DepositHistory } from "quincena-off-chain";
import type { ReactNode } from "react";

import { payText } from "../text/money";
import { dateText } from "../text/time";

const EXPLORER = "https://preprod.cardanoscan.io/transaction/";
const SHORT = 10;

function TransactionLink({ txHash }: { txHash: string }): ReactNode {
  return (
    <a href={EXPLORER + txHash} className="code" target="_blank" rel="noreferrer">
      {txHash.slice(0, SHORT)}…
    </a>
  );
}

/** Every movement of the money of a deposit, with its transaction. */
export function Payments({ history }: { history: DepositHistory }): ReactNode {
  const { deposit, lockedAt, payments } = history;
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">What happened</th>
            <th scope="col">Transaction</th>
            <th scope="col" className="number">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="payment-date">{dateText(lockedAt)}</td>
            <td>The client locked the pay</td>
            <td className="payment-link">
              <TransactionLink txHash={deposit.utxo.input.txHash} />
            </td>
            <td className="number">{payText(deposit, deposit.payment.total)}</td>
          </tr>
          {payments.map(({ txHash, time, quantity, to }) => (
            <tr key={txHash}>
              <td className="payment-date">{dateText(time)}</td>
              <td>
                {to === "contractor"
                  ? "The contractor withdrew"
                  : "The client recovered what was left"}
              </td>
              <td className="payment-link">
                <TransactionLink txHash={txHash} />
              </td>
              <td className="number">{payText(deposit, quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
