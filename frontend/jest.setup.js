import { TextDecoder, TextEncoder } from "node:util";

// jsdom omits these, and react-router needs them.
Object.assign(globalThis, { TextDecoder, TextEncoder });
