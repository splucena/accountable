# Status

Accountable is a sales CRM a small team shares on the web: everyone signs in, works on the same data in Supabase, and sees who added each record. It has a dashboard, a pipeline board, tables and record pages for deals, contacts and organizations, a search box that finds any of them, and a light and a dark theme. The multi-user change (branch `multi-user`) is built and its automated tests pass; the by-hand gates against Supabase and Render are still to do (see Next).

## How to run it

You need Node 24 or later (Node 26 LTS is installed), uv, Google Chrome for the end-to-end tests, and gitleaks for `npm run check`.

1. `npm install` and `uv sync` (again after pulling or switching branches).
2. Create `.env` from `.env.example` with `DATABASE_URL` (Supabase's pooled connection string), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Add the team's users in Supabase's dashboard (Authentication).
3. `npm run dev`, then open http://localhost:5173 and sign in. The first start against an empty Supabase database creates the tables and loads the sample data.
4. `npm run dev:test` runs the app without Supabase, in test mode, on http://localhost:5190: sign in with any email and the password `test-password`. Its data is a SQLite file, `data/dev-test.db`, made fresh at each start.
5. `npm run build`, then `npm start`, runs the built app on http://localhost:8000 the way Render does (it needs `.env`).
6. `npm run seed` resets the data to the sample data. Against Supabase it asks you to type `yes` first.
7. `npm test` runs every test: Vitest, pytest and Playwright. `npm run check` runs every check and then `npm test`; `npm run check:quick` skips the end-to-end tests; `npm run format` fixes the formatting. None of them touch Supabase or need the internet, with or without `.env`.

Deploying: connect the repo in Render, which reads `render.yaml`, and enter the three settings in the service's dashboard.

## Done

- **Sign-in, search, user menu and dark theme** (`docs/changes/multi-user/plan.md`, all three phases, branch `multi-user`):
  - **Sign-in (R50 to R57):** Supabase Auth with email and password through `@supabase/auth-js`; the session is kept in the browser and renewed. The backend checks every `/api` request's token against the project's public signing keys (kept in memory, fetched again at most once a minute) and takes the person from the token alone. Test mode swaps in a test sign-in, so the tests, CI and ui-check never reach Supabase.
  - **Who added it (R56, R72):** a `users` table, and `created_by` and `updated_by` on the four record tables, set from the token by every write, including the ones the app makes for the person. Record pages say "Added by … on …" and "Last changed by … on …"; timeline entries say "by …"; the sample data says "Sample data".
  - **Postgres and migrations (R3, R4, R68):** SQLAlchemy on Postgres through psycopg, with one Alembic baseline migration that runs at start-up on Postgres and SQLite; a database with no tables gets the sample data.
  - **Deployment (R66 to R71):** FastAPI serves the built frontend and the API from one address; `render.yaml`, `.env.example`, `npm run build`, `npm start`, `npm run dev:test`.
  - **Search (R58 to R61):** `GET /api/search` and a combobox in a new top bar on every screen. Case and accents fold the same way on SQLite and Postgres.
  - **User menu and themes (R55, R62 to R65):** the initials button with the email, Light, Dark and System, and Sign out. One palette (`frontend/src/lib/palette.ts`) mirrored in `tokens.css`; no other color is left in `src/`.
  - **Tests:** 255 pytest tests, 197 Vitest tests and 74 Playwright tests, all passing in `npm run check`. Unit tests fail at one second and on any network call; end-to-end tests fail on any request that leaves the machine, and a contrast sweep checks every screen and dialog in both themes.

- **Feedback hooks** (branch `harness`): a lefthook pre-commit hook (format the staged files, then lint, types and gitleaks), a Claude Code Stop hook that runs `npm run check:quick` and hands a failure back once, and a Claude Code hook that refuses edits to `.env`. `scripts/gitleaks.mjs` runs gitleaks for `npm run secrets` and the pre-commit hook, and says how to install it when it's missing.
- **Enforced standards** (branch `harness`): `npm run check`, `npm run check:quick` and `npm run format`. Prettier, ESLint (recommended JavaScript, TypeScript, React Hooks and jsx-a11y rules), ruff, a complexity limit of 15, tsc, ty, gitleaks and 80% unit test coverage. What the checks found was fixed rather than switched off:
  - TypeScript went from 7 to 6.0, because typescript-eslint doesn't support TypeScript 7 yet (it has no JavaScript API). ESLint is 9, because eslint-plugin-jsx-a11y doesn't support 10 yet.
  - React Hooks: refs written during render became `useEffectEvent`, effects that only set state were removed, `watch` became `useWatch`. In the searchable select, Enter before the results arrive now fetches the matches for what was typed and picks the first, instead of waiting in an effect.
  - Accessibility: the table row ignores clicks on its own links and buttons, so those no longer stop the click going further. The search box's `autoFocus` went, since the popover already focuses it. One rule is turned off on one line, with your approval: the searchable select's options take clicks, while the search box handles the keyboard for them (the ARIA combobox pattern).
  - Complexity: `deleteMessage`, `ActivityForm` and `seed.build` were split up. The sample data is unchanged; `build()` gives exactly the same rows.
  - ty: the new id after an insert comes from `RETURNING`, and checked values are asserted not to be `None`.
  - Line endings: `.gitattributes` keeps every file LF, so Prettier and ruff agree on Windows.
  - A bug the new tests found: "Clear search" on Deals left the stage filter on, and on Contacts it could leave the status filter on, because each filter was cleared with its own change to the address. One change now clears them all.
  - Frontend tests went from 48 to 107; coverage is about 95% of statements and 87% of branches. Backend coverage is 97%.
- **Docs reorganized** (branch `harness`): `docs/spec.md` now describes the whole product as it stands, with the problem statement, and the settled decisions and concerns folded in as Rules 1 to 7 and into the requirements (R1 to R49 keep their numbers). The MVP's intent and plan moved to `docs/changes/mvp/`. AGENTS.md says to read the spec first and only the current change's folder; REVIEW.md flags code the spec doesn't describe.
- **MVP built** (`docs/changes/mvp/plan.md`, all eight phases, branch `mvp`):
  - **Backend:** FastAPI on SQLite through SQLAlchemy Core. Money in whole cents. Every stage-change rule (probability, "Moved from" entry, funnel fields, close date, customer on Won) lives in one service the board and the form share. Deletes follow R19 to R21 in one transaction. The backend alone decides late, due and overdue.
  - **Frontend:** React and TypeScript after mockup B. Searchable, sortable, paged tables; forms with the same checks and messages as the backend; keyboard use throughout; drag and drop (mouse and keyboard) on the board with figures that change on drop and roll back if the save fails; the dashboard's line, bar, pipeline and funnel charts.
  - **Tests:** 161 pytest tests (including a speed test with 1,000 organizations, 5,000 contacts and 2,000 deals, every call under 300 ms), 48 Vitest tests and 31 Playwright tests in Google Chrome. Each end-to-end test fails on any console error or warning.
- **Earlier on this branch:** the MVP intent clarified (`docs/changes/mvp/intent.md`), the spec written (`docs/spec.md`, R1 to R49, decisions 1 to 7; concerns 8 to 13 built as proposed), mockup B chosen (`docs/mockups/`), and the build plan (`docs/changes/mvp/plan.md`).

### Where the build differs from the plan

- **Native selects** for stage, status and activity type rather than Radix Select. They're fully keyboard-friendly and simpler; the searchable record select uses a Radix Popover.
- **Validation errors** come back as `422 {"errors": {field: message}}`. Responses are shaped by small functions in `backend/api/models.py`, not Pydantic response models.
- **The small chips** (`StageChip`, `StatusChip`, `LateChip`, `Money`) share one file, `components/Chips.tsx`.
- **Speed in the browser** is measured moving between screens inside the app. A full browser reload in development takes about a second, because Vite serves its modules unbundled; that's a development-server cost, not the app's.
- **Vite 8** won't start a second dev server for the same project, so the end-to-end frontend runs with `--bypass-lock` on its own port.
- **pytest** prints one warning from Starlette asking for `httpx2` instead of `httpx`. It's harmless; swapping the package was left for you to approve.

### Where the multi-user build differs from its plan

- **Dates in record responses.** Every organization, contact, deal and activity also carries `created_at` and `updated_at`, which "Added by … on {date}" needs. The spec's API note names only `created_by` and `updated_by`.
- **"Last changed" shows** when the time or the person differs from the add. Times are kept to the second, so a change by someone else in the same second still shows.
- **A bug the tests found:** dragging a card within its own column didn't record who moved it. It now does; renumbering the other cards still doesn't count as a change.
- **A bug the end-to-end tests found:** `POST /api/test/reset` left the user directory's memory behind after emptying the `users` table, so the next change failed its foreign key. The reset now clears it.
- **No public API documentation.** `/docs`, `/redoc` and `/openapi.json` are switched off, since R53 says only the built pages are served without a token.
- **The empty-field messages** on the sign-in screen are "Enter your email." and "Enter your password."; the spec doesn't give wording. Choosing a search result clears the search box.
- **Contrast fixes in the light theme too**, found by the sweep: muted text is a little darker (`#566b73`, from `#5e747c`, which was 4.29:1 on the overdue tint), the small labels in the board's column headers lost their 80% opacity, and the count badge on the Negotiation header darkens the fill instead of lightening it.
- **The contrast sweep** (`e2e/contrast.ts`) skips text inside charts, which sits on shapes rather than backgrounds (`palette.test.ts` checks those stage pairs), and disabled controls, which the contrast rules exempt. No text is listed as a known false positive.
- **Chart colors** are CSS variables in the SVG attributes; Chrome resolves them, so no `getComputedStyle` fallback was needed.
- **Vitest runs four workers** (`maxWorkers: 4`). With one per CPU, the first test in a file went past the one-second limit under coverage; with four the slowest is about 0.8 s.
- **One existing end-to-end spec changed by one line:** `pipeline.spec.ts` counted late cards before the board had loaded. The app now waits a moment for the session first, which exposed the race, so the test now waits for the first card.
- **Old database files are refused.** A SQLite file from before this change has no `users` table; start-up stops and says to delete it. A file made from the table definitions (`npm run seed` in test mode) is adopted as up to date. The end-to-end tests and `npm run dev:test` start from a fresh file each time.
- **Test-mode servers** start through `scripts/test-servers.mjs` (`scripts/dev-test.mjs`, `scripts/test-api.mjs`), on ports 8200 and 5190 for `npm run dev:test`, so it can run beside `npm run dev` and the end-to-end tests.
- **`.page-head` styles stay** for `PageHeader` shown without a top bar (in a test).
- **Postgres is not tested automatically.** Everything automated runs on SQLite; the Supabase gates below are by hand.

### Review fixes

- **Fetching the signing keys is rate-limited.** A token's key ID is read before the token is checked, so a flood of made-up IDs made every request call Supabase. The keys are now fetched again at most once a minute, or five seconds after a failed fetch.
- **The signed-in person's row is checked on every request.** The user cache skipped the check, so after `npm run seed` in another process emptied `users`, the next save failed its foreign key until a restart. `remember` now looks the row up by ID each time.

## Next

- **The by-hand gates against Supabase**, which need your `.env` and a real user:
  - Phase 1: open `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` and check it lists keys (if not, turn on the asymmetric signing keys); `npm run dev`, sign in as a real user, check the sample data loaded into Supabase, add a record and see "Added by" with your email; then `npm run build` and `npm start` and do the same on port 8000.
  - Phase 2: search against Supabase from the dashboard, a table and a record page, in capitals and with an accented name.
  - Phase 3: every screen, dialog and chart in both themes with the console open; ui-check against `npm run dev:test`; the first deploy to Render, signing in at its `onrender.com` address. Render's Python runtime may not have Node 24; if the build fails there, `render.yaml` needs to install Node first or move to a Docker runtime.
- The merge into `main`. The review and `docs/IMPROVE.md` are done.
