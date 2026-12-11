import type { BuiltTx, MeshWallet } from "@meshsdk/core";

import { hasBundledBlueprint } from "../core/blueprint.js";
import type { Deployment } from "../core/certificate.js";
import { waitForTx } from "../core/chain.js";
import type { Quincena } from "../core/quincena.js";
import type { ProtocolSettings } from "../core/settings.js";
import {
  connectFromEnv,
  deploymentFile,
  loadDeployment,
  loadEnv,
  type QuincenaEnv,
  topupOnDevnet,
} from "../node/index.js";
import type { ChainProvider } from "../provider/index.js";

/** What a wallet needs to send a transaction. */
export type Sender = { provider: ChainProvider; wallet: MeshWallet };

/** A wallet connected to the deployment of this network. */
export type Session = Sender & {
  quincena: Quincena;
  settings: ProtocolSettings;
  deployment: Deployment;
};

/** ADA that the devnet faucet gives to a wallet. */
const DEVNET_FUNDS = "10000";

export function requireEnv(): QuincenaEnv {
  if (!hasBundledBlueprint()) {
    throw new Error("No blueprint bundled. Run `just build` from the project root.");
  }
  const result = loadEnv();
  if (!result.ok) {
    throw new Error(
      `Missing configuration: ${result.missing.join(", ")}. See .env.example.`,
    );
  }
  return result.env;
}

export async function openSession(): Promise<Session> {
  const env = requireEnv();
  const deployment = loadDeployment(env);
  if (deployment === null) {
    throw new Error(
      `No deployment yet (${deploymentFile(env)}). Run \`launch\` first.`,
    );
  }
  return { ...(await connectFromEnv(env, deployment)), deployment };
}

/** On a local devnet, give the wallet some ada. */
export async function fundOnDevnet({ provider, wallet }: Sender): Promise<void> {
  await topupOnDevnet(provider, await wallet.getChangeAddress(), DEVNET_FUNDS);
}

/** Sign, submit, and wait until the transaction is on chain. */
export async function send(
  built: BuiltTx,
  { provider, wallet }: Sender,
): Promise<void> {
  await built.sign();
  await built.submit();
  console.log(`Transaction ${built.txHash}`);
  await waitForTx(provider, built.txHash, await wallet.getChangeAddress());
}
