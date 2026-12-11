import { Buffer } from "buffer";

// Mesh expects these globals of Node.js. Import this file before Mesh.

const process = { browser: true, env: {}, version: "", nextTick: queueMicrotask };

Object.assign(globalThis, { Buffer, process });
