import { type Deposit, paymentKeyOf, type Roles } from "quincena-off-chain";
import { type ReactNode, useState } from "react";

import { CheckItem, CheckList } from "../components/CheckList";
import { CopyButton } from "../components/CopyButton";
import { Field } from "../components/Field";
import { Terms } from "../components/Terms";
import { depositPath, linkTo } from "../routes";
import { payText } from "../text/money";
import { durationText } from "../text/time";

// What a contractor reads before they start to work.

export function Guarantees({ deposit }: { deposit: Deposit }): ReactNode {
  const { datum, payment, certificate } = deposit;
  const timeToClaim = durationText(datum.recoveryTime - datum.endTime);
  return (
    <section className="column stack">
      <h2>What the contract guarantees</h2>
      <CheckList>
        <CheckItem kind="good" title="The full pay is already locked">
          {payText(deposit, payment.total)}, from the first day.
        </CheckItem>
        <CheckItem kind="good" title="The client cannot stop your pay">
          Not even if they change their mind.
        </CheckItem>
        <CheckItem kind="good" title="You have time to withdraw">
          {timeToClaim} after the work ends.
        </CheckItem>
      </CheckList>
      <CopyButton text={linkTo(depositPath(certificate))}>
        Copy link to this page
      </CopyButton>
    </section>
  );
}

type Owner = "unknown" | "invalid" | "mine" | "another";

function ownerOf(address: string, deposit: Deposit): Owner {
  if (address.trim() === "") return "unknown";
  try {
    const isMine = paymentKeyOf(address.trim()) === deposit.datum.beneficiary.hash;
    return isMine ? "mine" : "another";
  } catch {
    return "invalid";
  }
}

const ANSWERS: Record<Owner, ReactNode> = {
  unknown: null,
  invalid: <CheckItem kind="bad" title="This is not the address of a wallet" />,
  mine: <CheckItem kind="good" title="The pay goes to this wallet" />,
  another: (
    <CheckItem kind="bad" title="The pay goes to another wallet">
      Do not start to work. Ask the client for a new deposit.
    </CheckItem>
  ),
};

/** The contractor checks, without a wallet, that the pay goes to them. */
function AddressCheck({ deposit }: { deposit: Deposit }): ReactNode {
  const [address, setAddress] = useState("");
  return (
    <div className="stack-s">
      <Field
        label="Does it go to your wallet? Paste your address"
        className="code"
        placeholder="addr_test1…"
        autoComplete="off"
        spellCheck={false}
        value={address}
        onChange={setAddress}
      />
      <div role="status">
        <CheckList>{ANSWERS[ownerOf(address, deposit)]}</CheckList>
      </div>
    </div>
  );
}

type AgreedTermsProps = { deposit: Deposit; roles: Roles };

export function AgreedTerms({ deposit, roles }: AgreedTermsProps): ReactNode {
  return (
    <section className="column card stack">
      <h2>Is this what you agreed?</h2>
      <Terms deposit={deposit} recoveryName="Client can recover from" />
      {roles.contractor ? (
        <CheckList>{ANSWERS.mine}</CheckList>
      ) : (
        <AddressCheck deposit={deposit} />
      )}
    </section>
  );
}
