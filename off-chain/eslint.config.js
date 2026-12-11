import { defineConfig, strictTypeScript } from "./eslint.base.js";

const NODE_ONLY = ["node:*", "dotenv", "**/node/*", "**/cli/*"];

export default defineConfig(
  { ignores: ["dist/", "src/blueprint.generated.ts"] },
  strictTypeScript(import.meta.dirname),
  {
    // These layers must run in a browser: they cannot depend on Node.js or on
    // the layers above them.
    files: ["src/core/**/*.ts", "src/provider/**/*.ts"],
    ignores: ["src/**/*.test.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: NODE_ONLY }] },
  },
  {
    files: ["src/core/**/*.ts"],
    ignores: ["src/**/*.test.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [...NODE_ONLY, "**/provider/*"] }],
    },
  },
  {
    files: ["src/cli/**/*.ts"],
    rules: { "no-console": "off" },
  },
  {
    files: ["src/**/*.test.ts"],
    rules: { "max-lines-per-function": "off" },
  },
);
