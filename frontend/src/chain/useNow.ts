import { chainTime } from "quincena-off-chain";
import { useEffect, useState } from "react";

import { useChain } from "./chain";

const TICK_MS = 1_000;
const SYNC_MS = 20_000;

/**
 * The time of the chain (POSIX ms), every second. The clock of this computer
 * can be wrong, so the latest block corrects it. A block is always some
 * seconds old: the largest difference we have seen is the closest one.
 */
export function useNow(): number {
  const { provider } = useChain();
  const [now, setNow] = useState(() => Date.now());
  const [offset, setOffset] = useState<number | null>(null);

  useEffect(() => {
    const sync = async () => {
      try {
        const difference = (await chainTime(provider)) - Date.now();
        setOffset((known) => Math.max(known ?? difference, difference));
      } catch {
        // Keep the last known difference. The next sync can work.
      }
    };
    void sync();
    const timer = setInterval(() => void sync(), SYNC_MS);
    return () => clearInterval(timer);
  }, [provider]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return now + (offset ?? 0);
}
