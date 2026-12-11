import type { Deposit } from "quincena-off-chain";
import type { ReactNode } from "react";

import { payText } from "../text/money";
import { dateText } from "../text/time";
import { Fact, Facts } from "./Facts";

type TermsProps = { deposit: Deposit; recoveryName: string };

/** What the client and the contractor agreed. */
export function Terms({ deposit, recoveryName }: TermsProps): ReactNode {
  const { datum, payment } = deposit;
  return (
    <Facts>
      <Fact name="Pay">{payText(deposit, payment.total)}</Fact>
      <Fact name="Starts">{dateText(datum.startTime)}</Fact>
      <Fact name="Ends">{dateText(datum.endTime)}</Fact>
      <Fact name={recoveryName}>{dateText(datum.recoveryTime)}</Fact>
    </Facts>
  );
}
