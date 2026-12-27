/** Flat, dotted fields (`error.type`, `client.route`); undefined values are dropped. */
export type LogFields = Record<string, string | number | boolean | undefined>;
