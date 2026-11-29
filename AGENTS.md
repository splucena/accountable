# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It is a short summary of the whole product as it stands today, with an index of the area files.
- `docs/specs/`: one file per product area (deals, pipeline, dashboard and so on), holding that area's requirements (R1 to R72), data model, API and screens, plus `rules.md`, `architecture.md`, `look-and-feel.md` and `testing.md`. After `docs/spec.md`, read only the area files the current change touches. A change keeps every file it affects, `docs/spec.md` included, up to date in the same change, on its branch.
- `docs/changes/<branch name>/`: one folder per change, named after its branch, holding its `intent.md` (what the change is for) and `plan.md` (how it's built). Read only the current change's folder, the one for the branch you're on. The other folders are history: they may be out of date, and `docs/spec.md` and `docs/specs/` override them.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in every change.
- `docs/REVIEW.md`: the review policy
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge.

Update `docs/STATUS.md` when you finish a piece of work

## Install, run and test

Needs Node 24 or later, uv, Google Chrome (for the end-to-end tests) and gitleaks (for `npm run check`; `winget install gitleaks` on Windows, `brew install gitleaks` on a Mac). `npm run dev` and `npm start` also need `.env` with the three settings (see `.env.example`) and an internet connection; the tests and `npm run dev:test` need neither.

- `npm install` and `uv sync`: install everything (again after pulling or switching branches)
- `npm run dev`: starts the API on http://127.0.0.1:8000 and the app on http://localhost:5173, against Supabase. Sign in with a user added in Supabase's dashboard.
- `npm run dev:test`: the same app in test mode on http://localhost:5190 (API on 8200), with its own SQLite file (`data/dev-test.db`, fresh each start) and the test sign-in: any email, password `test-password`. For ui-check and for trying the app without Supabase.
- `npm run build` and `npm start`: build the frontend, then serve it and the API on http://localhost:8000 (or `PORT`), the way Render does
- `npm run seed`: empties the database and loads the sample data again; against Supabase it asks you to type `yes` first
- `npm test`: Vitest, then pytest, then Playwright; fails if any test fails or unit test coverage is under 80%
- `npm run test:web`, `npm run test:api`, `npm run test:e2e`: one runner at a time
- `npm run check`: every check, and what to run before calling a change done: Prettier and ESLint, ruff format and ruff check, complexity of at most 15 per function, tsc and ty, gitleaks, then `npm test`. It fails if any of them fails.
- `npm run check:quick`: the same without the end-to-end tests
- `npm run format`: fixes the formatting (Prettier and ruff format)

## Hooks

- **Before each commit** (lefthook, `lefthook.yml`, installed by `npm install`): formats the staged files, then runs lint, types and gitleaks on what's staged. No tests, so it stays quick.
- **When Claude Code finishes a turn** (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick`. If it fails, the output comes back to fix, once; after that the turn can end, with a warning if it still fails.
- **Before Claude Code changes a file or runs a command** (`.claude/hooks/protect-env.mjs`): refuses any edit to `.env` (or `.env.local` and the like, but not `.env.example`), including any shell command that names it. The person edits `.env` themselves.

Don't weaken a check to make it pass (a rule turned off, a lower threshold, a disable comment, a wider gitleaks allowlist) without asking first.

The end-to-end tests start their own servers on ports 8100 and 5180 with their own database (`e2e/.tmp/e2e.db`), so they can run while `npm run dev` is running and never touch your data.

## Mistakes reviews have caught more than once

- **A kept copy that's gone out of date.** Anything held on to (a cache in the backend, a snapshot in the query cache, a value saved before a request) can be changed underneath by another request, another tab or another process (`npm run seed`). Before acting on a kept copy, say what changes it and check it or work from the current state. In the MVP, undoing a failed card move restored a board saved before later moves. In multi-user, the user cache was trusted after `/api/test/reset` (caught by the end-to-end tests) and then `npm run seed` (caught by review) emptied the table.

## Where the code is

- `backend/`: FastAPI. `db/` holds every query (SQLAlchemy Core, no raw SQL), `services/` the business rules (stage changes, board positions, deletes, follow-ups), `api/` the routes and request checks, `auth.py` the token check, `migrations/` the Alembic migrations, `static.py` the built frontend, `seed.py` the sample data, `clock.py` the one place that knows "today".
- `frontend/src/`: React. `pages/` one per screen, `features/pipeline` and `features/dashboard` their parts, `forms/` the record forms, `components/` shared pieces (the top bar, search and user menu too), `lib/` types, API client, sign-in (`auth.ts`, `AuthProvider.tsx`), theme, formatting, stages, form checks and the board's pure functions. Every color is in `lib/palette.ts`, mirrored in `styles/tokens.css`; a test fails on a color anywhere else.
- `e2e/`: Playwright specs; `fixtures.ts` resets the data before each test and fails any test that logs a console error or warning.

Settings: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (in `.env`, or Render's dashboard; a real environment variable wins). `ACCOUNTABLE_TEST=1` turns on test mode: a SQLite file named by `ACCOUNTABLE_DB`, the test sign-in (`POST /api/test/sign-in`) and `POST /api/test/reset`, and the three settings are ignored. The backend refuses to start in test mode when `RENDER` is set. `ACCOUNTABLE_TODAY=YYYY-MM-DD` fixes "today".

Every route under `/api` needs a token, checked in `backend/auth.py`. The backend's tests sign in through `backend/tests/conftest.py`, the frontend's through `frontend/src/test/render.tsx` (a fake `AuthClient`), and the end-to-end tests through `e2e/fixtures.ts` (the `person` option; `null` is signed out). Unit tests fail at one second and on any network call.
