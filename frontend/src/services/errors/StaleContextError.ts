/** The server rejected a write because the user or household it targeted has changed since it was loaded. */
export class StaleContextError extends Error {}
