# Spec: Architecture

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

How the app is built, and what every area shares.

## Architecture

```
Browser ── React app (Vite, port 5173) ──/api proxy──> FastAPI (port 8000) ──> SQLAlchemy Core ──> SQLite file
```

- **Frontend** (`frontend/`): React, TypeScript and Vite. Vite's dev server proxies `/api` to the backend, so there's no CORS setup. Routing with React Router. Server data through TanStack Query, which caches it and handles the optimistic updates on the board.
- **Backend** (`backend/`): FastAPI. `backend/db/` owns the SQLAlchemy Core tables and every query; route handlers in `backend/api/` call it and never build queries themselves, and there is no raw SQL. Requests are checked by Pydantic models; responses are shaped by small functions in `backend/api/models.py`. Business rules (probabilities, stage-change entries, the customer rule, the funnel fields, board positions, deletes, follow-up states) live in `backend/services/`, so they apply the same way whether a change comes from the board or a form. `backend/clock.py` is the one place that knows today's date.
- **Database:** one SQLite file, `data/accountable.db`, git-ignored. Only column types that work in both SQLite and Postgres are used, and there is no per-user data or owner column.
- **Settings:** `ACCOUNTABLE_DB` sets the database file, `ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes today's date, and `ACCOUNTABLE_TEST=1` adds `POST /api/test/reset` for the end-to-end tests.
- **Commands:** root `package.json` scripts. `npm run dev` runs uvicorn and Vite together with `concurrently`. `npm run seed` runs the Python seed script through `uv run`. `npm test` runs Vitest, then pytest, then Playwright.

## Libraries

| Need | Library |
|---|---|
| Tables (sorting state, columns) | TanStack Table |
| Server data, caching, optimistic updates | TanStack Query |
| Charts | Recharts |
| Drag and drop on the board | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Dialogs, confirmations, the searchable select's popover, segmented controls | Radix UI primitives |
| Forms and checks | React Hook Form with Zod |
| Icons | Lucide |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Dates | date-fns |

## Data model for every table

All tables have an integer `id` and `created_at` and `updated_at` timestamps.

Indexes on every foreign key, on `deals(stage, position)`, on `activities(occurred_at)`, on `activities(follow_up_date)`, and on the name columns used for sorting.

## API conventions

JSON over `/api`. List endpoints take `q`, `sort`, `order` (`asc` or `desc`), `page` and `page_size` (default 25), and return `{ items, total, page, page_size }`. Validation errors return `422 {"errors": {field: message}}`, which the forms show beside the fields.

| Method and path | Purpose |
|---|---|
| `POST /api/test/reset` | Reload the sample data; only when `ACCOUNTABLE_TEST=1` |

Every response that includes a deal includes `is_late`, worked out by the backend (Rule 4). Every response with a follow-up includes its state: `overdue`, `today`, `upcoming` or `later`.
