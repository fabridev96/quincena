import { type ReactNode, useEffect, useMemo } from "react";

import { ChainContext, connectToChain } from "./chain/chain";
import { readProviderConfig } from "./chain/config";
import { DepositPage } from "./pages/DepositPage";
import { HomePage } from "./pages/HomePage";
import { NewDepositPage } from "./pages/NewDepositPage";
import { ProofPage } from "./pages/ProofPage";
import { SetupPage } from "./pages/SetupPage";
import { HOME, type Route, useRoute } from "./routes";
import { useWalletSession, WalletContext } from "./wallet/wallet";
import { WalletButton } from "./wallet/WalletButton";

function Header({ children }: { children?: ReactNode }): ReactNode {
  return (
    <header className="header">
      <a href={HOME} className="brand">
        Quincena
      </a>
      <span className="network">Preprod test network</span>
      {children}
    </header>
  );
}

function Page({ route }: { route: Route }): ReactNode {
  switch (route.page) {
    case "home":
      return <HomePage />;
    case "new-deposit":
      return <NewDepositPage />;
    case "deposit":
      return <DepositPage key={route.certificate} certificate={route.certificate} />;
    case "proof":
      return <ProofPage key={route.certificate} certificate={route.certificate} />;
  }
}

/** The app, when it can reach the chain. */
function ConnectedApp(): ReactNode {
  const wallet = useWalletSession();
  const route = useRoute();
  const path = window.location.hash;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  return (
    <WalletContext value={wallet}>
      <Header>
        <WalletButton />
      </Header>
      <Page route={route} />
    </WalletContext>
  );
}

export function App(): ReactNode {
  const chain = useMemo(() => {
    const config = readProviderConfig();
    return config && connectToChain(config);
  }, []);

  return (
    <div className="app">
      {chain === null ? (
        <>
          <Header />
          <SetupPage />
        </>
      ) : (
        <ChainContext value={chain}>
          <ConnectedApp />
        </ChainContext>
      )}
    </div>
  );
}
