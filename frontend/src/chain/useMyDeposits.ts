import { type Deposit, rolesOf } from "quincena-off-chain";
import { useEffect, useState } from "react";

import { useWallet } from "../wallet/wallet";
import { useChain } from "./chain";

/** The open deposits of the connected wallet, or null while there is no answer. */
export function useMyDeposits(): Deposit[] | null {
  const { deposits } = useChain();
  const { wallet } = useWallet();
  const [mine, setMine] = useState<Deposit[] | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const read = async () => {
      if (wallet === null) return null;
      const all = await deposits.list();
      return all.filter(({ datum }) => {
        const { contractor, client } = rolesOf(datum, wallet.keys);
        return contractor || client;
      });
    };
    read().then(
      (found) => {
        if (isCurrent) setMine(found);
      },
      () => {
        if (isCurrent) setMine(null);
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [deposits, wallet]);

  return mine;
}
