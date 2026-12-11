import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import type { Deployment } from "../core/certificate.js";
import type { QuincenaEnv } from "./env.js";

/**
 * Where the deployment of this network is saved. It only holds public chain
 * data, so committing it is safe. A local devnet starts empty every time, so
 * its file is ignored by git.
 */
export function deploymentFile(env: QuincenaEnv): string {
  const name = env.provider.kind === "yaci" ? "devnet" : env.network;
  return `deployments/${name}.json`;
}

export function loadDeployment(env: QuincenaEnv): Deployment | null {
  const path = deploymentFile(env);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8")) as Deployment;
}

export function saveDeployment(env: QuincenaEnv, deployment: Deployment): void {
  const path = deploymentFile(env);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(deployment, null, 2)}\n`);
}
