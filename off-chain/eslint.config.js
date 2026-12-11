import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// Prettier decides the format; ESLint looks for mistakes and bad structure.
// The principles behind these rules are in ../CONTRIBUTING.md.

const UPPER_LAYERS = ["node:*", "dotenv", "**/node/*", "**/cli/*"];

export default defineConfig(
  { ignores: ["dist/", "src/blueprint.generated.ts"] },
  {
    files: ["src/**/*.ts"],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: "error",
      "no-console": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true },
      ],

      // Small units: one function, one job.
      complexity: ["error", 10],
      "max-depth": ["error", 3],
      "max-lines": ["error", { max: 350 }],
      "max-lines-per-function": ["error", { max: 60, skipComments: true }],
      "max-params": ["error", 4],
    },
  },
  {
    // The protocol must run in a browser: it cannot depend on Node.js or on
    // the layers that use it.
    files: ["src/core/**/*.ts"],
    ignores: ["src/**/*.test.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: UPPER_LAYERS }] },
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
