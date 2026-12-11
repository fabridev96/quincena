import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadEnv } from "./env.js";

const NAMES = [
  "CARDANO_NETWORK",
  "INDEXER_URL",
  "YACI_ADMIN_URL",
  "DEMETER_API_KEY",
  "MNEMONIC",
];

/** Load the configuration from these variables, and from no file. */
function load(variables: Record<string, string>) {
  for (const [name, value] of Object.entries(variables)) vi.stubEnv(name, value);
  return loadEnv([]);
}

describe("configuration", () => {
  beforeEach(() => {
    for (const name of NAMES) vi.stubEnv(name, undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses Demeter on a public network", () => {
    const result = load({
      CARDANO_NETWORK: "preprod",
      DEMETER_API_KEY: "key",
      MNEMONIC: "one  two",
    });
    expect(result).toMatchObject({
      ok: true,
      env: {
        network: "preprod",
        mnemonic: ["one", "two"],
        provider: {
          kind: "blockfrost",
          urlOrKey: "https://key.cardano-preprod.blockfrost-m1.demeter.run/api/v0",
        },
      },
    });
  });

  it("uses a local devnet if there is one, with no API key", () => {
    const result = load({ INDEXER_URL: "http://localhost:8080", MNEMONIC: "one" });
    expect(result).toMatchObject({
      ok: true,
      env: { provider: { kind: "yaci", url: "http://localhost:8080" } },
    });
  });

  it("says what is missing", () => {
    const result = load({ CARDANO_NETWORK: "moon" });
    expect(result).toEqual({
      ok: false,
      missing: [
        expect.stringContaining("CARDANO_NETWORK"),
        expect.stringContaining("DEMETER_API_KEY"),
        "MNEMONIC",
      ],
    });
  });
});
