import type { Deposit } from "quincena-off-chain";
import { useCallback, useEffect, useState } from "react";

import { useChain } from "./chain";

const POLL_MS = 8_000;

export type DepositState =
  | { status: "loading" }
  | { status: "unreachable" }
  | { status: "missing" }
  | { status: "open"; deposit: Deposit }
  /** It was open, and now all the money is out. */
  | { status: "closed" };

function afterReading(before: DepositState, deposit: Deposit | null): DepositState {
  if (deposit !== null) return { status: "open", deposit };
  const wasOpen = before.status === "open" || before.status === "closed";
  return { status: wasOpen ? "closed" : "missing" };
}

/** The deposit with this certificate, always up to date. */
export function useDeposit(certificate: string): {
  state: DepositState;
  refresh: () => void;
} {
  const { deposits } = useChain();
  const [state, setState] = useState<DepositState>({ status: "loading" });

  const read = useCallback(async () => {
    try {
      const deposit = await deposits.find(certificate);
      setState((before) => afterReading(before, deposit));
    } catch {
      // Keep what we know: the next read can work.
      setState((before) =>
        before.status === "loading" ? { status: "unreachable" } : before,
      );
    }
  }, [deposits, certificate]);

  useEffect(() => {
    void read();
    const timer = setInterval(() => void read(), POLL_MS);
    return () => clearInterval(timer);
  }, [read]);

  return { state, refresh: () => void read() };
}
