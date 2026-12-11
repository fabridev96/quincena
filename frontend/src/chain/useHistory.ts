import type { DepositHistory } from "quincena-off-chain";
import { useEffect, useState } from "react";

import { useChain } from "./chain";

export type HistoryState =
  | { status: "loading" }
  | { status: "unreachable" }
  | { status: "missing" }
  | { status: "found"; history: DepositHistory };

/** The history of a certificate, read once. */
export function useHistory(certificate: string): HistoryState {
  const { history: reader } = useChain();
  const [state, setState] = useState<HistoryState>({ status: "loading" });

  useEffect(() => {
    let isCurrent = true;
    const show = (next: HistoryState) => {
      if (isCurrent) setState(next);
    };
    reader.read(certificate).then(
      (history) =>
        show(history === null ? { status: "missing" } : { status: "found", history }),
      () => show({ status: "unreachable" }),
    );
    return () => {
      isCurrent = false;
    };
  }, [reader, certificate]);

  return state;
}
