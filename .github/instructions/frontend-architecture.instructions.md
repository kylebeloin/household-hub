---
description: "Frontend layering, models, zod validation and service conventions. Use when adding or changing anything under frontend/src/models, services, utils, view-models, or when validating API responses."
applyTo: "frontend/src/{models,services,utils,view-models}/**"
---

# Frontend architecture

## Layers

Dependencies point one way, from higher to lower:

`pages` -> `components` -> `view-models` -> `services` -> `models` -> `utils`

Enforced: ESLint `no-restricted-imports` per layer. A lower layer importing a higher one fails lint.

## Models (`models/`)

- One file per resource: the `IFoo` interface and its zod schema together.
- **Schema is tied to the interface with `satisfies`**: `export const fooSchema = z.object({...}) satisfies z.ZodType<IFoo>`. The compiler then fails if they drift.
- Export through `models/index.ts`; import from `../models`.

## Services (`services/`)

- One folder per feature (`services/household/`) with an `index.ts` barrel; import from the folder, not its files. A service is a **static class** named `FooService` in `FooService.ts`, with static async methods (`HealthService.getHealth`). Static methods keep call sites trivial and can be passed as loaders.
- Interfaces, error classes (`errors/`) and zod schemas (`fooSchemas.ts`) the service needs live in their own files beside it, not inside the service file.
- A service fetches, checks the status code against a **named constant** of accepted codes, validates the body, and returns typed data. It throws on failure.
- **Validate every response** with `zodValidate(json, schema)` from `utils/validation`. It returns a `Result` and preserves the original object. Never trust `response.json()` as a type.
- Accept an optional `AbortSignal` and pass it to `fetch`.
- `EnvironmentService` is the only place that reads `import.meta.env`. Everything else asks it (`isProduction()`). Enforced: ESLint.

## View-models (`view-models/`)

- A view-model is a `useFooViewModel` hook. It composes `useResource` (see data-fetching) and returns only what the UI needs.
- It never renders JSX and never imports from `components` or `pages`.

## Utils (`utils/`)

- `utils/types` holds shared types (`Result`). `utils/validation` holds validation helpers (`zodValidate`). Each folder has an `index.ts` barrel. Utils import nothing from other layers.

## Known trade-off

Static services cannot be injected. Tests mock the module, or pass a loader into the hook. Revisit if services gain state or need test doubles.
