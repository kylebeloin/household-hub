// The polyfill, not the global: Safari does not ship Temporal yet.
export { Temporal } from "temporal-polyfill";
export { useNow } from "./useNow";
