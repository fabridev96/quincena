import { MeshWallet } from "@meshsdk/core";

import type { Deployment } from "../core/certificate.js";
import { Quincena } from "../core/quincena.js";
import { ProtocolSettings } from "../core/settings.js";
import { type ChainProvider, createProvider } from "../provider/index.js";
import { resolveNetwork } from "./devnet.js";
import type { QuincenaEnv } from "./env.js";

/**
 * Wire up a provider (Yaci devnet or Demeter, per the environment) and a
 * mnemonic-backed MeshWallet. The wallet is initialized and ready to use.
 */
export async function createWalletFromEnv(env: QuincenaEnv): Promise<{
  wallet: MeshWallet;
  provider: ChainProvider;
}> {
  // The wallet and the contracts share this one provider object on purpose:
  // MeshWallet reads its UTxOs through the provider's shared cache (kept for
  // 10 s), and a submit clears that cache, so the next build sees the UTxOs
  // the last one spent as gone.
  const provider = createProvider(env.provider);
  const wallet = new MeshWallet({
    networkId: env.networkId,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words: env.mnemonic },
  });
  await wallet.init();
  return { wallet, provider };
}

/**
 * Wire up the provider, the wallet, and the Quincena deployment of this
 * network. For the command line; a browser app does this with its own wallet.
 */
export async function connectFromEnv(
  env: QuincenaEnv,
  deployment: Deployment,
): Promise<{
  quincena: Quincena;
  settings: ProtocolSettings;
  wallet: MeshWallet;
  provider: ChainProvider;
}> {
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  return {
    quincena: new Quincena({ provider, wallet, network, deployment }),
    settings: new ProtocolSettings({
      provider,
      wallet,
      network,
      deployment: deployment.settings,
    }),
    wallet,
    provider,
  };
}
