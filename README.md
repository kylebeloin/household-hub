# Household Hub

A local POC foundation for a shared household calendar and planner. This is
not yet a usable calendar, chore tracker, grocery list, or notification system.
The [ERD](erd.md) describes the target domain and the boundary for future
read-only calendar imports; only the initial household table exists today.

## Local development

Requirements: Docker with Compose. Copy `.env.example` to `.env` if you want to
change the local database settings, then run:

```sh
docker compose up
```

Open <http://localhost:5173> for the PWA shell or
<http://localhost:5173/kiosk> for the large-screen placeholder. The frontend
proxies `/api` to the API; <http://localhost:3000/api/health> checks the
PostgreSQL connection and returns HTTP 503 when it is unavailable. The database
has a persistent named volume and is not exposed on the host. Compose runs
migrations before starting the API.

The example credentials and defaults are **only for local development**. If
changing them, use URL-safe values because Compose constructs `DATABASE_URL`
from them. Changing credentials after the database volume has been initialized
does not update the existing PostgreSQL user. Stop with `docker compose down`;
`docker compose down -v` also deletes all local database data.

## Migrations and checks

Run pending migrations again and run the API tests, including the PostgreSQL
smoke test, against the Compose database with:

```sh
docker compose exec api npm run migrate
docker compose exec api npm test
```

The API and frontend are separate Node projects. From each directory, use
`npm ci`, then `npm run build` for a production build. In `backend`, `npm test`
also runs the API tests; the PostgreSQL smoke test is skipped unless
`DATABASE_URL` is set. It creates and removes an isolated temporary schema, so
the database user must have permission to create schemas.
For local development outside Compose, use Node.js 22.12 or later, set
`DATABASE_URL` in the backend, and run `npm run migrate` and `npm run dev`.
Run `npm run dev` in the frontend separately; its API proxy defaults to
`http://localhost:3000` and can be changed with `API_PROXY_TARGET`.
Migrations are transactional and can be rerun; add future ordered migrations
without changing migrations already applied.

## PWA limitations

The manifest, icons, and service worker provide an installable shell, but
offline navigation and household data are not supported. Push subscriptions
and notifications are not implemented. On
iPhone, installation and Web Push require HTTPS and an app installed to the
home screen (and a supported iOS version); public HTTPS and deployment are
intentionally out of scope. Browsers also permit service workers on localhost
for development, but a phone accessing a plain HTTP LAN address does not get
that exception. The service worker is registered only in production; PWA
behavior should be checked with a production build and a secure origin.
A production web server would also need to serve `index.html` for `/kiosk`
and forward `/api` to the backend.
