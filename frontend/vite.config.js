import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // The protocol, from its source: one copy of the code and of Mesh.
      "quincena-off-chain": path("../off-chain/src/index.ts"),
      // Mesh asks for some Node.js modules.
      buffer: path("../off-chain/node_modules/buffer/index.js"),
      crypto: path("./src/shims/crypto.ts"),
      events: path("./src/shims/events.cjs"),
      stream: path("./src/shims/stream.cjs"),
    },
  },
  define: { global: "globalThis" },
  server: {
    fs: {
      allow: [
        ".",
        "../off-chain/src",
        "../off-chain/deployments",
        "../off-chain/node_modules",
      ],
    },
  },
});
