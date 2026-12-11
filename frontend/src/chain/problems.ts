import { TermsError } from "quincena-off-chain";

// What went wrong, in words that a user can read.

/** The error codes of Mesh that a user can do something about. */
const BY_CODE = new Map([
  ["SIGN_DECLINED", "You did not sign. Nothing was sent."],
  ["INSUFFICIENT_FUNDS", "Your wallet does not have enough ada."],
  [
    "INSUFFICIENT_COLLATERAL",
    "Your wallet needs 5 ada of collateral. Turn it on in the wallet's settings.",
  ],
  [
    "INVALID_COLLATERAL",
    "Your wallet needs 5 ada of collateral. Turn it on in the wallet's settings.",
  ],
  ["NETWORK_MISMATCH", "Your wallet is on another network. Change it to preprod."],
  ["EVALUATION_FAILED", "The contract did not accept it. Nothing was sent."],
  ["REJECTED", "The network did not accept it. Nothing was sent. Try again."],
  [
    "UTXO_NOT_FOUND",
    "The network does not know the money in your wallet. Is it on preprod?",
  ],
]);

const UNKNOWN = "Something went wrong. Try again.";
/** The address of a provider can hold its API key: never show it. */
const LINK = /\w+:\/\/\S+/g;

function codeOf(error: Error): string {
  return "code" in error && typeof error.code === "string" ? error.code : "";
}

export function problemsOf(error: unknown): readonly string[] {
  if (error instanceof TermsError) return error.problems;
  if (!(error instanceof Error)) return [UNKNOWN];
  return [BY_CODE.get(codeOf(error)) ?? error.message.replace(LINK, "the provider")];
}
