# Spec: Architecture

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

How the app is built, and what every area shares.

## Architecture

```
Browser ── React app (Vite, port 5173) ──/api proxy──> FastAPI (port 8000) ──> SQLAlchemy Core ──> Postgres on Supabase
   └── signs in with Supabase Auth, then sends its token with every request

On Render:  Browser ──> FastAPI (one address: built frontend and /api) ──> Postgres on Supabase
```

- **Frontend** (`frontend/`): React, TypeScript and Vite. Vite's dev server proxies `/api` to the backend, so there's no CORS setup. The browser keeps the person's Supabase session and sends its token with every API request (R51, R53). Routing with React Router. Server data through TanStack Query, which caches it and handles the optimistic updates on the board.
- **Backend** (`backend/`): FastAPI. `backend/db/` owns the SQLAlchemy Core tables and every query; route handlers in `backend/api/` call it and never build queries themselves, and there is no raw SQL. Requests are checked by Pydantic models; responses are shaped by small functions in `backend/api/models.py`. Business rules (probabilities, stage-change entries, the customer rule, the funnel fields, board positions, deletes, follow-up states) live in `backend/services/`, so they apply the same way whether a change comes from the board or a form. `backend/clock.py` is the one place that knows today's date. The token is checked in one place, before any route runs, and the person it names is handed to the services, which record them as `created_by` and `updated_by` (R56). On Render, FastAPI also serves the built frontend (R66).
- **Database:** Postgres on Supabase, reached through `DATABASE_URL`. The tests and test mode use SQLite files of their own. Only column types that work in both are used, and versioned migrations, run when the backend starts (R68), build the tables on both. Records say who added and last changed them, and there are no owners or permissions.
- **Settings:** `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env` or Render (R69). `ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes today's date. `ACCOUNTABLE_TEST=1` turns on test mode and `ACCOUNTABLE_DB` names its SQLite file.
- **Commands:** root `package.json` scripts. `npm run dev` runs uvicorn and Vite together with `concurrently`. `npm run seed` runs the Python seed script through `uv run`. `npm run build` builds the frontend and `npm start` runs the built app the way Render does (R70). `npm run dev:test` starts the backend and frontend in test mode, with a SQLite file of its own and the sample data, for the ui-check agent and for trying the app without Supabase. `npm test` runs Vitest, then pytest, then Playwright.

## Libraries

| Need | Library |
|---|---|
| Tables (sorting state, columns) | TanStack Table |
| Server data, caching, optimistic updates | TanStack Query |
| Charts | Recharts |
| Drag and drop on the board | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Dialogs, confirmations, the searchable select's popover, segmented controls, the user menu | Radix UI primitives |
| Forms and checks | React Hook Form with Zod |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Dates | date-fns |

## Data model for every table

All tables except `users` have an integer `id` and `created_at` and `updated_at` timestamps. The organizations, contacts, deals and activities tables also have `created_by` and `updated_by`, each nullable and pointing to `users.id`: who added the record and who last changed it. The backend sets both from the signed-in person's token (R53, R56) and never reads them from a request. Sample data leaves both empty (R72). `users` is described in `accounts.md`.

Indexes on every foreign key, on `deals(stage, position)`, on `activities(occurred_at)`, on `activities(follow_up_date)`, and on the name columns used for sorting.

## API conventions

JSON over `/api`. Every route needs a signed-in person's token (R53); a request without one gets `401`. List endpoints take `q`, `sort`, `order` (`asc` or `desc`), `page` and `page_size` (default 25), and return `{ items, total, page, page_size }`. Validation errors return `422 {"errors": {field: message}}`, which the forms show beside the fields.

| Method and path | Purpose |
|---|---|
| `POST /api/test/reset` | Reload the sample data; only in test mode |
| `POST /api/test/sign-in` | `{ email, password }`: a test token (R57); only in test mode, and the one route that needs no token |

Every response that includes an organization, contact, deal or activity includes `created_by` and `updated_by` as the person's email, or null for sample data, and no request accepts either. Every response that includes a deal includes `is_late`, worked out by the backend (Rule 4). Every response with a follow-up includes its state: `overdue`, `today`, `upcoming` or `later`.

## Test mode

`ACCOUNTABLE_TEST=1` turns on test mode, for the unit tests, the end-to-end tests and the ui-check agent. In test mode:

- The database is the SQLite file named by `ACCOUNTABLE_DB`. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are ignored, so test mode can't reach Supabase, whatever `.env` holds.
- `POST /api/test/reset` and `POST /api/test/sign-in` exist, and the backend accepts the test tokens that sign-in returns (R57).
- The backend refuses to start if `RENDER` is set, which Render always does, and `render.yaml` never sets `ACCOUNTABLE_TEST`, so test sign-in can't be switched on in production.

Outside test mode none of this exists.
