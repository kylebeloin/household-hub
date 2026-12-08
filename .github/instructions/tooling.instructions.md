---
description: "Docker dev environment, dependency changes and lint tooling. Use when installing or upgrading packages, editing compose files, debugging a container that fails to resolve a package, or changing ESLint config."
applyTo: "{compose.yaml,scripts/**,**/package.json,eslint.config.mjs}"
---

# Tooling and environment

- **Containers install dependencies only at start.** `api` and `frontend` run `npm ci` in their start command with `node_modules` in named volumes. After adding or upgrading a dependency, run `docker compose restart frontend` (or `api`). A "failed to resolve" error for a package that is in `package.json` almost always means the container predates the install.
- **Formatting lives at the repo root** too: `prettier` with the default options (`.prettierrc.json` is empty on purpose) and `.prettierignore`. Run `npm run format` from the root; do not add Prettier to a package or set per-package options. ESLint carries no stylistic rules, so the two do not conflict.
- **Install with exact versions**: `npm install <pkg> --save-exact`, run inside the package folder, and commit the lockfile.
- **TypeScript is 7 in each package** (frontend and backend), used through `tsc`. It has no JavaScript API, so tools that parse TypeScript cannot use it.
- **Linting lives at the repo root** with its own `typescript@6`, ESLint, `typescript-eslint` and `eslint-plugin-react-hooks`. Run `npm run lint` from the root. Do not add ESLint to a package. Revisit when typescript-eslint supports TypeScript 7.
- **Enforce rules with lint before writing prose.** When a new convention can be checked mechanically, add it to `eslint.config.mjs`, prove it fires on a throwaway violating file, then delete that file. Document only what cannot be linted.
- **Verify bundle effects** with a throwaway build: `npx vite build --outDir /tmp/dist --emptyOutDir`, then remove it. Do not leave build output or scratch files in the repo.
- **Production** is `compose.prod.yaml` (`npm run prod:up`): multi-stage `backend/Dockerfile` and `frontend/Dockerfile`, with Caddy (`frontend/Caddyfile`) serving the build, the SPA fallback, `/api` proxying and HTTPS. Migrations run as the one-shot `migrate` service from compiled `dist/`. Keep the dev `compose.yaml` and the prod file independent.
