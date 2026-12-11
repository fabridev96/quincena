import { type Balance, type Deposit } from "quincena-off-chain";
import type { ReactNode } from "react";

import { fractionOf, payText } from "../text/money";
import { boxesOf } from "../text/time";
import { PayStrip, StripLegend } from "./PayStrip";

type DepositStripProps = { deposit: Deposit; balance: Balance };

/** Where the pay of a deposit is now. */
export function DepositStrip({ deposit, balance }: DepositStripProps): ReactNode {
  const { total, earned, claimed, claimable } = balance;
  const { count, unit } = boxesOf(deposit.datum.startTime, deposit.datum.endTime);
  return (
    <section className="stack-s" aria-label="Where the pay is">
      <PayStrip
        count={count}
        claimed={fractionOf(claimed, total)}
        earned={fractionOf(earned, total)}
      />
      <StripLegend
        withdrawn={`${payText(deposit, claimed)} withdrawn`}
        ready={`${payText(deposit, claimable)} ready to withdraw`}
        locked={`${payText(deposit, total - earned)} not earned yet`}
      />
      {unit !== null && <p className="hint">Each box is one {unit} of work.</p>}
    </section>
  );
}
