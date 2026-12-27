const maxLength = 200;

/** Removes query strings and replaces record-like path segments with `:id`. */
export function routeTemplate(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0];
  return pathname
    .split("/")
    .map((segment) =>
      /\d/.test(segment) || segment.length > 32 ? ":id" : segment,
    )
    .join("/")
    .slice(0, maxLength);
}
