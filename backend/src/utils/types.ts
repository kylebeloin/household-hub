export type Result<T, E extends Error = Error> = [T, null] | [null, E];
