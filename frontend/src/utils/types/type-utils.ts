
/**
 * Extracts the keys of an object type whose values are strings.
 */
export type StringKeys<T> = {
  [K in keyof T]: T[K] extends string ? K : never;
}[keyof T];