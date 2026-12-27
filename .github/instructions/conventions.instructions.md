---
description: "Naming, exports, TypeScript and style conventions for all TypeScript in this repo. Use when writing or reviewing any .ts or .tsx code."
applyTo: "**/*.{ts,tsx}"
---

# Code conventions

Format: **Rule** - why. `Enforced:` names what fails if it is broken.

- **Interfaces are prefixed `I`** (`IHealth`, `IHealthRepository`). Type aliases are exempt. Enforced: ESLint `naming-convention`.
- **Named exports only.** No `export default`, so imports stay greppable and renames are safe. Enforced: ESLint `no-restricted-exports`. Config files that a tool requires to default-export are outside `src` and not linted.
- **Barrels re-export by name** (`export { X, type IX } from "./X"`), never `export *`, so a folder's public API is visible in its `index.ts`. Enforced: ESLint `ExportAllDeclaration`.
- **No `enum`.** Use a `const` object plus a derived type: `export const X = { A: "a" } as const; export type X = (typeof X)[keyof typeof X];`. Use `typeof X.A` where a single member is needed as a type. Enforced: ESLint. Parameter properties (`constructor(private readonly x: X)`) are allowed in both packages.
- **No `NodeJS.*` types in frontend code.** The browser `setTimeout` returns a number; use `ReturnType<typeof setTimeout>`. Enforced: ESLint.
- **Prettier defaults** (double quotes, semicolons, 80 columns) for every file it covers; markdown and `frontend/public` are ignored. Enforced: `npm run format:check`. Run `npm run format` before finishing.
- **Adopt. A resource's model interfaces have the same names in both packages** (the backend's `ITodoItemInput` is the frontend's `ITodoInput` today), so a field can be traced across the API by name.
- **Pin dependencies to exact versions** (`npm install --save-exact`). Reproducible container installs.
- **Comments say only why**, in one short line. Never restate the next line or explain a change to a reviewer. Use JSDoc on exported types and functions whose contract is not obvious from the signature.
- **`Result<T, E>` (`utils/types`) for expected failures**, in both packages. Success is `[data, null]`, failure is `[null, error]`. Check the second element first. `E` is an `Error` (the backend uses `DomainError` subclasses) or, in the frontend, any non-empty value.
- **Backend: no `try`/`catch`.** Wrap the throwing call in `tryCatch` and branch on the error; see [backend](backend.instructions.md#errors). Enforced: ESLint in `backend`. The frontend has `utils/tryCatch` with the same shape; it is not yet enforced or used by services.
- **Do not edit files that the user or formatter may have changed without re-reading them.** Re-read before every edit.

## Verification

Run `npm run lint` at the repo root, then `npx tsc -b` in `frontend` and `npx tsc --noEmit -p .` in `backend`. The linter runs from the repo root and uses its own TypeScript 6 because typescript-eslint does not yet support TypeScript 7. Do not add `typescript-eslint` to a package.
