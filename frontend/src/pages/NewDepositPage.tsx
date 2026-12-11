import { feeFor, TermsError } from "quincena-off-chain";
import { type ReactNode, useRef, useState } from "react";

import { DEPLOYMENT } from "../chain/config";
import { CopyButton } from "../components/CopyButton";
import { Fact, Facts } from "../components/Facts";
import { Field } from "../components/Field";
import { PayStrip } from "../components/PayStrip";
import { TransactionButton } from "../components/TransactionButton";
import { depositPath, linkTo } from "../routes";
import { adaText } from "../text/money";
import { boxesOf, durationText, fromDateField } from "../text/time";
import { useWallet } from "../wallet/wallet";
import {
  amountIn,
  datesOf,
  type DepositForm,
  emptyForm,
  PRESETS,
  termsIn,
} from "./deposit-form";

const FEE_PERCENT = DEPLOYMENT.feeBps / 100;
/** The network does not allow smaller payments. It is a little less than this. */
const LEAST_FEE = 1_000_000n;

function feeOf(amount: bigint): bigint {
  const fee = feeFor(amount, DEPLOYMENT.feeBps);
  return fee > LEAST_FEE || amount === 0n ? fee : LEAST_FEE;
}

type FormProps = {
  form: DepositForm;
  onChange: (changes: Partial<DepositForm>) => void;
};

function Dates({ form, onChange }: FormProps): ReactNode {
  return (
    <>
      <div className="stack-s">
        <span className="label" id="presets">
          How long is the period?
        </span>
        <div role="group" aria-labelledby="presets" className="buttons">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              className="button-outline"
              onClick={() => onChange(datesOf(preset, Date.now()))}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>
      <div className="fields">
        <Field
          label="Starts"
          type="datetime-local"
          value={form.start}
          onChange={(start) => onChange({ start })}
        />
        <Field
          label="Ends"
          type="datetime-local"
          value={form.end}
          onChange={(end) => onChange({ end })}
        />
      </div>
      <Field
        label="You can recover what is left from"
        type="datetime-local"
        value={form.recovery}
        onChange={(recovery) => onChange({ recovery })}
        hint={`At least ${durationText(DEPLOYMENT.claimWindow)} after the end, so the contractor has time to withdraw.`}
      />
    </>
  );
}

function Contractor({ form, onChange }: FormProps): ReactNode {
  const { wallet } = useWallet();
  const own = wallet?.address ?? null;
  return (
    <div className="stack-s">
      <Field
        label="Contractor's address"
        className="code"
        placeholder="addr_test1…"
        autoComplete="off"
        spellCheck={false}
        value={form.contractor}
        onChange={(contractor) => onChange({ contractor })}
        hint="Ask the contractor for it. The pay can only go there."
      />
      {own !== null && (
        <button
          type="button"
          className="button-outline"
          onClick={() => onChange({ contractor: own })}
        >
          Use my own address, to test alone
        </button>
      )}
    </div>
  );
}

function Fields({ form, onChange }: FormProps): ReactNode {
  return (
    <form className="column stack" onSubmit={(event) => event.preventDefault()}>
      <Contractor form={form} onChange={onChange} />
      <Field
        label="Pay for the whole period, in ada"
        inputMode="decimal"
        placeholder="1500"
        autoComplete="off"
        value={form.ada}
        onChange={(ada) => onChange({ ada })}
      />
      <Dates form={form} onChange={onChange} />
    </form>
  );
}

/** What each day of work pays. */
function rateText(amount: bigint, count: number, unit: string | null): string {
  if (amount === 0n || unit === null)
    return "The contractor earns the pay little by little";
  return `The contractor earns ${adaText(amount / BigInt(count))} ada ${unit === "hour" ? "an" : "a"} ${unit}`;
}

type SummaryProps = { form: DepositForm; onLocked: (certificate: string) => void };

function Summary({ form, onLocked }: SummaryProps): ReactNode {
  const amount = amountIn(form) ?? 0n;
  const fee = feeOf(amount);
  const { count, unit } = boxesOf(fromDateField(form.start), fromDateField(form.end));
  const certificate = useRef("");
  return (
    <aside className="column card stack">
      <h2>{rateText(amount, count, unit)}</h2>
      <PayStrip count={count} claimed={0} earned={0} />
      <Facts>
        <Fact name="Pay">{adaText(amount)} ada</Fact>
        <Fact name={`Quincena fee, ${FEE_PERCENT}% (at least 1 ada)`}>
          {adaText(fee)} ada
        </Fact>
        <Fact name="You pay now">
          <span className="total">{adaText(amount + fee)} ada</span>
        </Fact>
      </Facts>
      <TransactionButton
        label="Make the deposit"
        build={async (quincena) => {
          const read = termsIn(form);
          if ("problems" in read) throw new TermsError(read.problems);
          const deposit = await quincena.deposit(read.terms);
          certificate.current = deposit.certificate;
          return deposit.built;
        }}
        onDone={() => onLocked(certificate.current)}
      />
      <p className="hint">Your wallet shows the network fee before you sign.</p>
    </aside>
  );
}

function Locked({ certificate }: { certificate: string }): ReactNode {
  const link = linkTo(depositPath(certificate));
  return (
    <main className="page">
      <div className="stack-s">
        <h1>The pay is locked</h1>
        <p className="lead">
          Send this link to the contractor, so they can check the deposit before they
          start to work.
        </p>
      </div>
      <p className="code card">{link}</p>
      <div className="buttons">
        <CopyButton text={link}>Copy the link</CopyButton>
        <a href={depositPath(certificate)} className="button-outline">
          See the deposit
        </a>
      </div>
    </main>
  );
}

export function NewDepositPage(): ReactNode {
  const [form, setForm] = useState(() => emptyForm(Date.now()));
  const [locked, setLocked] = useState<string | null>(null);
  if (locked !== null) return <Locked certificate={locked} />;

  const change = (changes: Partial<DepositForm>) =>
    setForm((before) => ({ ...before, ...changes }));
  return (
    <main className="page">
      <div className="stack-s">
        <h1>Make a deposit</h1>
        <p className="lead">
          Lock the pay before the work starts. You cannot cancel it during the period.
        </p>
      </div>
      <div className="columns">
        <Fields form={form} onChange={change} />
        <Summary form={form} onLocked={setLocked} />
      </div>
    </main>
  );
}
