import tseslint from "typescript-eslint";

// The rules for all the TypeScript of the project. Prettier decides the format;
// ESLint looks for mistakes and bad structure. The principles behind these
// rules are in ../CONTRIBUTING.md.

const RULES = {
  eqeqeq: "error",
  "no-console": "error",
  "@typescript-eslint/consistent-type-definitions": ["error", "type"],
  "@typescript-eslint/consistent-type-imports": [
    "error",
    { fixStyle: "inline-type-imports" },
  ],
  "@typescript-eslint/explicit-module-boundary-types": "error",
  "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],

  // Small units: one function, one job.
  complexity: ["error", 10],
  "max-depth": ["error", 3],
  "max-lines": ["error", { max: 350 }],
  "max-lines-per-function": ["error", { max: 60, skipComments: true }],
  "max-params": ["error", 4],
};

/** The shared rules, for the TypeScript files under `root`/src. */
export function strictTypeScript(root) {
  return {
    files: ["src/**/*.{ts,tsx}"],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: root },
    },
    rules: RULES,
  };
}

export { defineConfig } from "eslint/config";
