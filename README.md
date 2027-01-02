# Household Hub

A local POC for a shared household calendar and planner: calendars with
recurring events, to-dos, chores and grocery lists, on phones (PWA) and a
kiosk screen. Notifications, calendar imports and points or rewards are not
built yet. See [PROJECT.md](PROJECT.md) for the goal and current features,
[ROADMAP.md](ROADMAP.md) for gaps and effort, and the [ERD](erd.md) for the
target domain and the boundary for future read-only calendar imports. User accounts are provisioned by an administrator
or household owner; there is no self-service sign-up.

## Design references

The [design reference boards](design/references/) are historical explorations,
not a specification of the current UI. Start with the
[mobile directions](design/references/household-hub-mobile-directions.html) and
[screen designs](design/references/household-hub-screens.html). Current design
work and follow-ups are in the [design handoff](design/HANDOFF.md).

## Local development

Requirements: Node.js 22.12 or later and Docker with the Compose plugin, or
Podman with `podman-compose` (`brew install podman podman-compose`, then
`podman machine init` and `podman machine start`).
Copy `.env.example` to `.env` and set `SESSION_SECRET` to a unique, random
secret of at least 32 characters. For example, generate one with
`node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
Keep it private and do not commit `.env`. Then run:

```sh
npm run dev
```

The startup script uses Docker if its daemon is running, otherwise Podman, then
recreates the containers (data and `node_modules` volumes are kept, so running
it again is a clean restart), waits for the database and API, and checks the frontend proxy. Compose installs the
container dependencies and runs migrations before starting the API. Backend
and frontend source directories are mounted into the containers: `tsx watch`
restarts the API and Vite hot-reloads frontend changes (Compose sets
`WATCH_POLLING=true` so Vite polls, because Podman's VM mounts don't forward
file events). Follow their output
with `npm run dev:logs`; stop the containers with `npm run dev:down`. These
and the other npm scripts run Compose through `scripts/compose.mjs`, which
picks the engine the same way. Commands shown below as `docker compose` work
with `podman compose` too.
`docker compose up` remains available for an attached, non-debug session.

Create an account from an interactive terminal after startup:

```sh
docker compose exec api npm run user:create -- --email person@example.com --display-name "Person" --role admin
```

The CLI prompts for a password of at least 12 characters without echoing it;
do not pass it on the command line. Roles are `admin` and `member` (the
default). An optional `--household-id` assigns an existing household.

After signing in, an admin without a household can create one on the Household
page. Its owner or an admin in the household can edit its name and IANA
timezone and create member accounts with temporary passwords of at least 12
characters. Members can view the household and its members. Owners and admins
can edit ordinary members, reset their passwords, and remove them; only admins
can change roles or manage admin accounts. The owner and the current user cannot
be removed. Removal detaches the account, signs out its sessions, clears its
active assignments, rotations and calendar associations, and retains activity
history. The detached account can still sign in but no longer has access to the
household. Only admins can delete a household; deletion detaches its users
without deleting their accounts.

On the Settings page, each user can choose a personal color and an optional
IANA timezone independently of the household. Unset preferences use defaults;
avatar uploads are not yet supported. A user's settings are returned as
`settings` on `GET /api/auth/me`, and each household member's settings on
`GET /api/household/members`; `PATCH /api/me/settings` updates your own.
Settings also lets users change their password (requiring the current one) or
sign out all devices. A password change, administrator reset, role change,
member removal or sign-out-all revokes all of the affected user's sessions.
The session-version migration signs out all existing sessions once.

If nobody can sign in to reset an account, a server operator can reset it from
an interactive terminal:

```sh
docker compose exec api npm run user:create -- --reset --email person@example.com
```

In the production stack, use
`docker compose -f compose.prod.yaml --env-file .env.production exec api node dist/userCli.js --reset --email person@example.com`.
The terminal prompts for the new password without echoing it. There is no
email-based recovery; share temporary passwords securely and change them after
signing in.

API clients can include `X-Household-Id` with household updates, deletion, and
member requests to reject a stale household view with HTTP 409 if the caller's
household has changed. The household is still selected from the current user,
not from this header.
Settings updates and account-security requests can similarly include `X-Expected-User-Id` to reject a stale
view with HTTP 409 if the signed-in user has changed. The session, not this
header, selects whose settings are updated.

### VS Code debugging

Open the repository root in VS Code and select **Household Hub: Full stack**
under Run and Debug. Its startup task runs `npm run dev:debug`, then attaches
the Node debugger and launches Chrome at the frontend. Without Chrome, select
**Household Hub: Full stack (Safari)**, which opens the frontend in Safari
instead. VS Code cannot debug Safari, so use Safari's Web Inspector (enable
**Show features for web developers** in Safari's Advanced settings) for
frontend breakpoints. The backend debugger
reconnects after watched source changes. The individual Backend and Frontend
launch configurations can attach to an already-running debug stack. The
**Household Hub: Logs**, **Migrate**, and **Stop** tasks are available from
Run Task. Stopping the debugger does not stop the containers.

Debug mode exposes the Node inspector on `127.0.0.1:9229` on the host. Anyone
able to connect to the inspector can execute code in the API; do not expose
it to untrusted networks. The inspector also listens inside the Compose
network, so use debug mode only in a trusted local environment.

Open <http://localhost:5173> for the PWA shell or
<http://localhost:5173/kiosk> for the large-screen kiosk. Tap **Groceries** to
see what's left to buy, or **+** to add an item without opening the list.
Tasks keep open items first, followed by chores completed today and recently
completed to-dos. Tap a checked task to reopen it.
On the To-dos page, **Manage lists** lets household members create and rename
lists. Deleting a list moves its to-dos to General after confirmation; General
cannot be renamed or deleted. Choose or create a list when adding a to-do, or
move an existing to-do by editing it. New to-dos default to General.
Task reordering uses a contained view transition where supported, keeping row
snapshots clipped to the checklist; iPadOS 17 uses immediate reordering.
Checkbox feedback and grocery disclosure motion work without view transitions
and respect reduced motion.
The frontend proxies `/api` to the API; <http://localhost:3000/api/health> checks the
PostgreSQL connection and returns HTTP 503 when it is unavailable. The database
has a persistent named volume and is not exposed on the host.

The example credentials and defaults are **only for local development**. If
changing them, use URL-safe values because Compose constructs `DATABASE_URL`
from them. Changing credentials after the database volume has been initialized
does not update the existing PostgreSQL user. Stop with `docker compose down`;
`docker compose down -v` also deletes all local database data.

## Development data

Fill the dev database with a full household (four members, calendars with
recurring events including a moved and a cancelled occurrence, a calendar Sam
hides, to-dos across General, Home upkeep and Travel, chores and grocery lists)
with `npm run seed`. Add `-- --reset` to replace earlier seed
data, or `-- --if-missing` to add it only when it is not there yet. Every seeded
user has an
`@household.test` email and the password `household-hub-seed`; sign in as
`alex@household.test` for the admin. The seed script is left out of production
builds. A PostgreSQL test seeds an empty schema and fails if any table stays
empty, so a new feature table needs seed data or an exemption with a reason.

## Migrations and checks

Run these from the repository root (VS Code has matching tasks under
**Tasks: Run Task**, named `Household Hub: …`):

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run migrate`   | Runs pending migrations in the api container                    |
| `npm run dev:restart -- frontend` | Restarts a container (or `api`) after a dependency change or when Vite serves stale modules |
| `npm run check`     | Format check, lint and type-check of every package              |
| `npm run typecheck` | Type-checks `frontend`, `backend` and `e2e` with their own `tsc` |
| `npm run test:dev`  | Startup script checks                                           |
| `npm run test:web`  | Frontend Jest tests on the host; arguments pass through to Jest |
| `npm run test:web:offline` | Jest tests for offline caching and service cache lifecycle |
| `npm run test:api`  | API tests, including PostgreSQL, in the api container           |
| `npm run test:e2e`  | End-to-end Playwright tests (see below)                         |
| `npm run test:e2e:loading` | Route recovery, calendar agenda, and grocery loading tests; arguments pass through |
| `npm run test:e2e:offline` | Calendar cache and production offline launch tests; arguments pass through |
| `npm run test:e2e:todos` | Only the to-do list end-to-end tests; arguments pass through |
| `npm run test:e2e:groceries` | Only the grocery item end-to-end tests (quick add, row actions); arguments pass through |
| `npm run test:e2e:themes` | Only the theme switching end-to-end tests; arguments pass through |
| `npm run test:e2e:visual` | Screenshots of every main page in each theme and scheme against a mocked API (no stack needed); `-- --update-snapshots` accepts intended changes |
| `npm run test:e2e:trace -- <trace.zip>` | Open a Playwright trace in the local viewer |
| `npm test`          | All of the above test suites in turn                            |

Use Node.js 26 outside Compose (run `nvm use` from the repository root).
The backend relies on native `Temporal`, which is not available by default in
Node.js 22. From each package directory, use `npm ci`, then `npm run build`
for a production build.

In `backend`, `npm test` runs Node.js tests through `tsx`. PostgreSQL tests
are skipped unless `DATABASE_URL` is set. They create and remove isolated
temporary schemas, so the database user must have permission to create schemas.
In `frontend`, `npm test` runs the Jest unit tests (no database or container
needed). VS Code's Jest integration is scoped to the frontend. The Jest Runner extension
uses `node --import tsx` for backend Run/Debug actions; make sure VS Code has
Node.js 26 on its `PATH`.

End-to-end tests in `e2e/` drive Chromium through Playwright against the dev
stack. `npm run test:e2e` prepares everything first: it starts the stack if it
is down, otherwise restarts the frontend container (with Podman on macOS, Vite
can miss edits made on the host), adds the seed data if it is missing, and
installs the e2e packages and Chromium. Arguments pass through to
`playwright test`, for example `npm run test:e2e -- --ui` or
`-- --repeat-each=3`. Set `E2E_BASE_URL` to run against another address
without touching the stack. The tests sign in as the seeded
`riley@household.test` and sign out all of that account's sessions, so they
never sign out `alex@household.test`.
Failed tests retain traces under `e2e/test-results`. Open one with
`npm run test:e2e:trace -- e2e/test-results/<test>/trace.zip` or the
**Household Hub: View e2e trace** task. Traces can contain private test data;
keep them local.

To debug tests with breakpoints, use the **Household Hub: Frontend tests** and
**Household Hub: E2E tests** launch configurations; the
**E2E tests (headed, step through)** one opens the Playwright inspector.

To start the backend outside Compose, set `DATABASE_URL`, `SESSION_SECRET`
and `CREDENTIALS_KEY` (64 hex characters) and run `npm run migrate` and
`npm run dev` in `backend`.
Run `npm run dev` in the frontend separately; its API proxy defaults to
`http://localhost:3000` and can be changed with `API_PROXY_TARGET`.
Migrations are transactional and can be rerun; add future ordered migrations
without changing migrations already applied.

## Self-hosted deployment

`compose.prod.yaml` runs a production stack separate from development (its
own Compose project and database volume): PostgreSQL, a one-shot `migrate`
job, the compiled API, and Caddy serving the built frontend. Caddy is the only
published service; it serves `index.html` for client-side routes, forwards
`/api` to the API, and obtains and renews HTTPS certificates automatically.

1. Point a DNS name at the server's public IP and forward TCP 80 and 443
   (and UDP 443 for HTTP/3) from the router to it. Both TCP ports are needed
   for certificate issuance.
2. Copy `.env.production.example` to `.env.production` and set
   `SITE_ADDRESS`, `POSTGRES_PASSWORD`, `SESSION_SECRET` and
   `CREDENTIALS_KEY` to new values (not the development ones).
   `CREDENTIALS_KEY` encrypts saved calendar feed addresses; changing it
   means those subscriptions have to be added again.
3. Start it with `npm run prod:up`; follow logs with `npm run prod:logs`;
   stop with `npm run prod:down`. After pulling changes, run
   `npm run prod:deploy`: it backs up the database, then rebuilds the images,
   applies new migrations and restarts.
4. Create the first account:
   `npm run prod:user:create -- --email person@example.com --display-name "Person" --role admin`.

To use a tunnel (Cloudflare Tunnel, Tailscale Funnel) instead of opening
router ports, set `SITE_ADDRESS=:80`, point the tunnel at
`http://<server>:80`, and keep `COOKIE_SECURE=true` since browsers still see
HTTPS.

After 10 failed sign-ins from one IP address within 15 minutes, login answers
HTTP 429 until the window expires. The API reads the client address from the
proxy, so set `TRUST_PROXY` to the number of proxies in front of it (Caddy
alone is 1). Behind a tunnel, Caddy sees the tunnel's address unless its
`trusted_proxies` option is configured, so failures are counted together.

`npm run prod:backup` writes a compressed `pg_dump` to
`backups/household-hub-<timestamp>.dump` (readable only by you, not
committed). Copy backups off the server. To roll back, check out the code
version that matches the backup, then run
`npm run prod:restore -- backups/<file>.dump`. After confirmation it backs up
the current database, stops the API, restores in a single transaction (a
failure leaves the database unchanged), then rebuilds and restarts the stack.
VS Code tasks **Household Hub: Production backup**, **deploy** and **restore**
wrap these.

## Themes

Settings > Appearance picks a palette (Aurora by default, or Aurora Prism)
and a light, dark or system mode. The choice is saved on the device only,
and `public/theme-boot.js` applies it before first paint. Saved Classic
preferences migrate to Aurora without changing the mode.
Add `?theme=aurora` or `?theme=aurora-prism` to a URL to preview a palette
without saving it. Set `VITE_DEFAULT_THEME=aurora-prism` when building the
frontend to change the default for devices that haven't chosen one.

Aurora and Aurora Prism share a floating dock (a side rail on wide screens).
Page headings, content and floating actions share the same edges, with a
maximum content width of 1120px. To-dos, Groceries and Chores put section
headings on that same edge, 8px above each list. Cards inset content by
12px horizontally (16px for forms), with 16px between sections.
Checklist and chore rows sit directly on their group surface, separated by
subtle dividers; hover and newly added item highlights remain visible.
Open **More** for Home, Chores, settings
and account actions. In Calendar, the underline below the month marks the
active view. Choose a view or use the arrows to move between date ranges.
In Month on phones, tap a date to see its agenda below the grid. The selected
date also becomes the starting date for a new event.
Day and Week fill the available height. Scroll the timeline to bring the
last hour clear of the floating add button. In browsers that support the
animation, switching from Day to 3 days (Week on desktop) moves the focused date
and its timeline into the first column and slides in the next days from the right.
**Today** appears beside the filter when away from today. A dot on the
filter means some calendars are hidden. An amber dot indicates unsaved
visibility changes, even if all calendars are currently shown.

`npm run test:e2e:visual` compares every main page in each theme and scheme
with the baselines in `e2e/tests/theme-visual.spec.ts-snapshots`. Baselines are
rendered on macOS; other platforms need their own.

## PWA limitations

The manifest, icons, and service worker provide an installable shell. After an
online visit completes the production service worker's installation, a fresh
tab or deep link can open without network access. The worker installs one
version of the app shell and its page assets together. Controlled tabs use
that version for navigation even when online. Close all app tabs to let a
waiting update activate, then reopen the app. The worker never handles API
requests.

On a network failure, the app can restore the last validated user before
their server-issued session expiry, along with saved household details and
previously loaded calendar metadata and event ranges from IndexedDB. No
credentials or session tokens are saved in IndexedDB. A rejected session or
successful sign-out clears these snapshots; a remote revocation can't be
detected without reaching the server. An offline banner shows the latest
saved-read time. You still need a connection for the first visit, unsaved
calendar ranges, and writes. Push
subscriptions and notifications are not implemented. On
iPhone, installation and Web Push require HTTPS and an app installed to the
home screen (and a supported iOS version). Browsers also permit service workers on localhost
for development, but a phone accessing a plain HTTP LAN address does not get
that exception. The service worker is registered only in production; PWA
behavior should be checked with a production build and a secure origin, such
as the self-hosted deployment above. Login credentials and session cookies need
HTTPS in transit; do not use the plain HTTP development server on an
untrusted network. Set `COOKIE_SECURE=true` when serving over HTTPS. Logging
out clears the browser cookie but does not revoke a copied cookie. Use
Settings' "Sign out all devices" or change the password to revoke that user's
cookies; rotating `SESSION_SECRET` invalidates all users' sessions.
