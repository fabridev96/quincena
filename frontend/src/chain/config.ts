import {
  type Deployment,
  demeter,
  type Network,
  type ProviderConfig,
} from "quincena-off-chain";

import deployment from "../../../off-chain/deployments/preprod.json";

// What this app talks to: the deployment of Quincena on preprod.

export const NETWORK = "preprod" satisfies Network;
export const NETWORK_ID = 0;
export const DEPLOYMENT: Deployment = deployment;

const textOf = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/** The provider in .env.local, or null if there is none. See .env.example. */
export function readProviderConfig(): ProviderConfig | null {
  const demeterKey = textOf(import.meta.env.VITE_DEMETER_API_KEY);
  if (demeterKey) return demeter(NETWORK, demeterKey);

  const projectId = textOf(import.meta.env.VITE_BLOCKFROST_PROJECT_ID);
  return projectId ? { kind: "blockfrost", urlOrKey: projectId } : null;
}
