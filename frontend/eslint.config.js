import { defineConfig, strictTypeScript } from "../off-chain/eslint.base.js";

// The same rules as the off-chain code, with the same tools.

export default defineConfig(
  { ignores: ["dist/"] },
  strictTypeScript(import.meta.dirname),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      // `onClick={() => setOpen(true)}` is the normal way to write an event.
      "@typescript-eslint/no-confusing-void-expression": [
        "error",
        { ignoreArrowShorthand: true },
      ],
    },
  },
);
