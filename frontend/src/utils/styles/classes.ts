/**
 * Helper to easily combine class names into a single string.
 * @param classNames The class names to combine.
 * @returns A single string containing all truthy class names separated by spaces.
 */
export function classes(
  ...classNames: (string | false | null | undefined)[]
): string {
  return classNames.filter(Boolean).join(" ");
}
