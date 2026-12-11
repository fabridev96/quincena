import { type ReactNode, useState } from "react";

import { installedWallets, type WalletExtension } from "./cip30";
import { useWallet } from "./wallet";

function NoWallet(): ReactNode {
  return (
    <p>
      We found no wallet. Install <a href="https://www.lace.io">Lace</a> or{" "}
      <a href="https://eternl.io">Eternl</a>, change it to the <strong>preprod</strong>{" "}
      network, and reload this page.
    </p>
  );
}

type PickerProps = {
  extensions: WalletExtension[];
  onPick: (extension: WalletExtension) => void;
};

function WalletPicker({ extensions, onPick }: PickerProps): ReactNode {
  if (extensions.length === 0) return <NoWallet />;
  return (
    <>
      <p>Choose a wallet on the preprod network:</p>
      <ul className="plain-list">
        {extensions.map((extension) => (
          <li key={extension.name}>
            <button
              type="button"
              className="button-outline"
              onClick={() => onPick(extension)}
            >
              {extension.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Connects and disconnects the wallet. */
export function WalletButton(): ReactNode {
  const { wallet, isConnecting, problem, connect, disconnect } = useWallet();
  const [extensions, setExtensions] = useState<WalletExtension[] | null>(null);

  if (wallet !== null) {
    return (
      <button type="button" className="button-outline" onClick={disconnect}>
        Disconnect {wallet.name}
      </button>
    );
  }
  const isOpen = extensions !== null;
  const pick = (extension: WalletExtension) => {
    setExtensions(null);
    void connect(extension);
  };
  return (
    <div className="wallet">
      <button
        type="button"
        className="button-outline"
        aria-expanded={isOpen}
        disabled={isConnecting}
        onClick={() => setExtensions(isOpen ? null : installedWallets())}
      >
        {isConnecting ? "Connecting…" : "Connect wallet"}
      </button>
      {isOpen && (
        <div className="wallet-menu">
          <WalletPicker extensions={extensions} onPick={pick} />
        </div>
      )}
      {!isOpen && problem !== null && (
        <p role="alert" className="wallet-menu bad">
          {problem}
        </p>
      )}
    </div>
  );
}
