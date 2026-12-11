import { createContext, useContext, useState } from "react";

import { useChain } from "../chain/chain";
import { type ConnectedWallet, connectTo, type WalletExtension } from "./cip30";

/** The wallet of the user, and how to change it. */
export type WalletSession = {
  wallet: ConnectedWallet | null;
  isConnecting: boolean;
  /** Why the last connection failed. */
  problem: string | null;
  connect: (extension: WalletExtension) => Promise<void>;
  disconnect: () => void;
};

export const WalletContext = createContext<WalletSession | null>(null);

export function useWallet(): WalletSession {
  const session = useContext(WalletContext);
  if (session === null) throw new Error("There is no wallet in this part of the app");
  return session;
}

export function useWalletSession(): WalletSession {
  const { provider } = useChain();
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [isConnecting, setConnecting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const connect = async (extension: WalletExtension) => {
    setProblem(null);
    setConnecting(true);
    try {
      setWallet(await connectTo(extension, provider));
    } catch (error) {
      // Wallets reject with their own objects, which are not always errors.
      setProblem(error instanceof Error ? error.message : "The wallet said no.");
    } finally {
      setConnecting(false);
    }
  };
  const disconnect = () => setWallet(null);
  return { wallet, isConnecting, problem, connect, disconnect };
}
