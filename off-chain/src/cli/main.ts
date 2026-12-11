import { COMMANDS, UsageError } from "./commands.js";

// The command line of Quincena. Every command works on the network of
// ../.env. See the Justfile for the same commands.

function usage(): string {
  const lines = [...COMMANDS].map(([name, { args, help }]) =>
    `  ${name} ${args}`.trimEnd().concat(`\n      ${help}`),
  );
  return ["Usage:", ...lines].join("\n");
}

async function main(): Promise<void> {
  const [name = "status", ...args] = process.argv.slice(2);
  const command = COMMANDS.get(name);
  if (command === undefined) throw new UsageError(`Unknown command "${name}".`);
  await command.run(args);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  if (error instanceof UsageError) console.error(`\n${usage()}`);
  process.exitCode = 1;
});
