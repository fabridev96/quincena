// Checks that the repository is written in English: code, comments and docs.
// It finds Spanish letters, and Spanish words that are not English words.
//
// Standalone: it needs only Node.js and git. Run it with `just lint`.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const thisFile = relative(root, fileURLToPath(import.meta.url));
const SKIPPED = new Set([
  thisFile,
  "frontend/package-lock.json",
  "off-chain/package-lock.json",
  "on-chain/aiken.lock",
]);

const LETTERS = /[áéíóúüñ¿¡]/i;
const WORDS =
  /\b(cliente|contrato|cuando|desde|deposito|dinero|fecha|hasta|pago|para|pero|porque|prueba|retiro|usuario)\b/i;

/** Every file that git tracks or would track. */
function files() {
  const args = ["ls-files", "--cached", "--others", "--exclude-standard"];
  const list = execFileSync("git", args, { cwd: root, encoding: "utf-8" });
  return list.split("\n").filter((file) => file !== "" && !SKIPPED.has(file));
}

const problems = files()
  .filter((file) => existsSync(resolve(root, file)))
  .flatMap((file) =>
    readFileSync(resolve(root, file), "utf-8")
      .split("\n")
      .map((line, index) => ({ line, place: `${file}:${index + 1}` }))
      .filter(({ line }) => LETTERS.test(line) || WORDS.test(line)),
  );

for (const { line, place } of problems) console.error(`${place}: ${line.trim()}`);
if (problems.length > 0) {
  console.error(`\n${problems.length} line(s) are not in English.`);
  process.exit(1);
}
