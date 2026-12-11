import { paymentKeyOf } from "../core/address.js";
import { LOVELACE, parseAda } from "../core/assets.js";
import { waitUntil } from "../core/chain.js";
import type { Deposit } from "../core/deposit.js";
import type { Quincena } from "../core/quincena.js";
import { launchSettings } from "../core/settings.js";
import {
  createWalletFromEnv,
  deploymentFile,
  loadDeployment,
  resolveNetwork,
  saveDeployment,
} from "../node/index.js";
import { formatDeposit, formatRows, formatTime } from "./format.js";
import { fundOnDevnet, openSession, requireEnv, send } from "./session.js";

/** One command of the terminal. To add one, add it to `COMMANDS`. */
export type Command = {
  /** The arguments, as the help shows them. */
  args: string;
  help: string;
  run: (args: string[]) => Promise<void>;
};

const FEE_BPS = 100; // 1%
const MINUTE_MS = 60_000;
const DEFAULT_CLAIM_WINDOW_MINUTES = 60 * 24 * 60; // 60 days

// --------------------------------------------------------------- arguments

/** The command was called with the wrong arguments. */
export class UsageError extends Error {}

function textArg(value: string | undefined): string {
  if (!value) throw new UsageError("An argument is missing.");
  return value;
}

/** A number of minutes, as milliseconds. */
function minutesArg(value: string | undefined): number {
  const minutes = Number(textArg(value));
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new UsageError(`"${String(value)}" is not a number of minutes.`);
  }
  return Math.round(minutes * MINUTE_MS);
}

// ---------------------------------------------------------------- commands

async function status(): Promise<void> {
  const { quincena, settings, deployment } = await openSession();
  const { paused, pending } = await settings.read();
  const deposits = await quincena.deposits.list();
  const next = pending
    ? ` (${pending.paused ? "pause" : "unpause"} at ${formatTime(pending.applyAfter)})`
    : "";
  console.log(
    formatRows([
      ["Certificate policy", quincena.policyId],
      ["Vesting address", quincena.vestingAddress],
      ["Treasury address", quincena.treasuryAddress],
      ["Settings address", settings.ref.address],
      ["Fee", `${deployment.feeBps / 100}%`],
      ["New deposits", (paused ? "paused" : "open") + next],
      ["Open deposits", String(deposits.length)],
    ]),
  );
  const now = await quincena.now();
  for (const deposit of deposits) console.log(`\n${formatDeposit(deposit, now)}`);
}

async function launch([minutes]: string[]): Promise<void> {
  const claimWindow = minutesArg(minutes ?? String(DEFAULT_CLAIM_WINDOW_MINUTES));
  const env = requireEnv();
  const file = deploymentFile(env);
  if (loadDeployment(env) !== null) {
    throw new Error(`Already deployed. Delete ${file} to start again.`);
  }
  const sender = await createWalletFromEnv(env);
  const { provider, wallet } = sender;
  await fundOnDevnet(sender);

  const network = await resolveNetwork(env, provider);
  const { built, deployment } = await launchSettings({ provider, wallet, network });
  await send(built, sender);
  saveDeployment(env, {
    settings: deployment,
    treasury: paymentKeyOf(await wallet.getChangeAddress()),
    feeBps: FEE_BPS,
    claimWindow,
  });
  console.log(`Saved to ${file}.\n`);
  await status();
}

async function setPaused(paused: boolean): Promise<void> {
  const session = await openSession();
  const { settings, provider } = session;

  const state = await settings.read();
  if (state.paused === paused && state.pending === null) {
    console.log("Nothing to change.");
    return;
  }

  let applyAfter = state.pending?.applyAfter;
  if (applyAfter === undefined || state.pending?.paused !== paused) {
    const proposal = await settings.proposePaused(paused);
    await send(proposal.built, session);
    applyAfter = proposal.applyAfter;
  }
  console.log(`Waiting until ${formatTime(applyAfter)} to apply the change…`);
  await waitUntil(provider, applyAfter);
  await send(await settings.apply(), session);
  console.log(paused ? "New deposits are paused." : "New deposits are open.");
}

async function deposit(args: string[]): Promise<void> {
  const contractor = textArg(args[0]);
  const amount = parseAda(textArg(args[1]));
  const startsIn = minutesArg(args[2]);
  const length = minutesArg(args[3]);

  const session = await openSession();
  const { quincena, deployment } = session;
  await fundOnDevnet(session);
  const startTime = (await quincena.now()) + startsIn;
  const endTime = startTime + length;
  const { built, certificate } = await quincena.deposit({
    contractor,
    unit: LOVELACE,
    amount,
    startTime,
    endTime,
    recoveryTime: endTime + deployment.claimWindow,
  });
  await send(built, session);
  await show([certificate]);
}

async function findDeposit(
  quincena: Quincena,
  certificate: string | undefined,
): Promise<Deposit> {
  const found = await quincena.deposits.find(textArg(certificate));
  if (found === null)
    throw new Error("There is no open deposit with this certificate.");
  return found;
}

async function show([certificate]: string[]): Promise<void> {
  const { quincena } = await openSession();
  const found = await findDeposit(quincena, certificate);
  console.log(formatDeposit(found, await quincena.now()));
}

async function withdraw(
  kind: "claim" | "recover",
  [certificate]: string[],
): Promise<void> {
  const session = await openSession();
  const { quincena } = session;
  const found = await findDeposit(quincena, certificate);
  await send(await quincena[kind](found), session);
}

export const COMMANDS: ReadonlyMap<string, Command> = new Map<string, Command>([
  [
    "status",
    { args: "", help: "Show the deployment and its open deposits.", run: status },
  ],
  [
    "launch",
    {
      args: "[claimWindowMinutes]",
      help: "Deploy Quincena on this network.",
      run: launch,
    },
  ],
  ["pause", { args: "", help: "Stop new deposits.", run: () => setPaused(true) }],
  [
    "unpause",
    { args: "", help: "Accept new deposits again.", run: () => setPaused(false) },
  ],
  [
    "deposit",
    {
      args: "<contractorAddress> <ada> <startsInMinutes> <lengthMinutes>",
      help: "Client: lock the pay of a period.",
      run: deposit,
    },
  ],
  ["show", { args: "<certificate>", help: "Show one deposit.", run: show }],
  [
    "claim",
    {
      args: "<certificate>",
      help: "Contractor: claim what was earned so far.",
      run: (args) => withdraw("claim", args),
    },
  ],
  [
    "recover",
    {
      args: "<certificate>",
      help: "Client: recover what was not claimed.",
      run: (args) => withdraw("recover", args),
    },
  ],
]);
