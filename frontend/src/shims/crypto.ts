import { Buffer } from "buffer";

// What Mesh asks from the "crypto" module of Node.js. It only uses it to make
// new wallets, and this app never does: it uses the wallet of the browser.

export function randomBytes(size: number): Buffer {
  return Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(size)));
}

export function pbkdf2Sync(): never {
  throw new Error("This app does not make wallets");
}

export default { randomBytes, pbkdf2Sync };
