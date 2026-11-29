# Plan: sign-in, search and a user menu

This plan builds what `docs/changes/multi-user/intent.md` asks for, as `docs/spec.md` and the area files in `docs/specs/` describe it. Requirement numbers (R1 to R72) and rule numbers refer to the spec. The new requirements are R50 to R72, in `accounts.md`, `search.md`, `deployment.md`, `look-and-feel.md` (R62 to R65) and `sample-data.md` (R72). No code is written yet.

Three things in the spec drive the shape of the plan:

- **Tests never touch Supabase.** Everything that talks to Supabase sits behind two seams: a token checker in the backend and a sign-in client in the frontend. Both have a test-mode twin (R57), so the tests, CI and ui-check run with no network and no secrets.
- **Every existing test depends on being signed in.** The two test helpers, `backend/tests/conftest.py` and `frontend/src/test/render.tsx`, sign in by default, so almost none of the 162 pytest, 107 Vitest and 31 Playwright tests need editing.
- **Dark mode touches the whole frontend.** The styles have 28 lines with a hard-coded color and the components another 32. The theme is built last, from one palette that a test checks.

## Files that change

The files are grouped into 13 parts. **Each file is in exactly one part, so the parts can be built by different agents at the same time without editing the same file.** Where a part needs a line added to a file that belongs to another part, the table says so ("Hookup") and the part that owns the file makes the change in the phase named.

Two rules keep the parts apart:

- A new component brings its own CSS file and imports it. Only part 10 edits `global.css` and `tokens.css`.
- All dependencies are added by part 1, in Phase 1, for all three phases, so `pyproject.toml`, `uv.lock` and the `package.json` files are never edited again.

### Interfaces the parts agree on

Parts are built against these, not against each other's code.

| Interface | Shape | Defined by | Used by |
|---|---|---|---|
| The signed-in person | `Person(id: str, email: str)`, from a FastAPI dependency `current_user` | 2 | 4, 5 |
| Who made a change | Every insert and update in `backend/db/` takes `by: str \| None = None`, the person's ID; `stamps(new, by)` sets `created_by` and `updated_by`; `None` means sample data | 3 | 2, 4 |
| Emails for IDs | `users.directory.email_for(user_id) -> str \| None`, an in-memory map that reloads when it meets an ID it doesn't know; `users.directory.remember(person)` looks up the person's row on each request and adds it when it's missing or updates it when their email changes | 3 | 2, 4 |
| Starting the database | `engine.connect(url)`, `engine.migrate(engine)`, `engine.has_tables(engine)`; `open_database(path)` stays, for the unit tests: SQLite file, tables from the table definitions | 3 | 2, tests |
| Case-folding in SQL | `unicode_lower(column)`: `lower()` on Postgres, a Unicode-aware Python function registered on every SQLite connection | 3 | 5 |
| Record responses | `created_by` and `updated_by` are emails or `null` on every organization, contact, deal and activity (R56); no request accepts either | 4 | 7 |
| Search response | `{ organizations: [{id, name}], contacts: [{id, name, organization_name}], deals: [{id, name, organization_name}] }` | 5 | 8 |
| Test sign-in | `POST /api/test/sign-in {email, password}` returns `{ access_token, email }`; the token is `test:<email>` | 2 | 6, 12 |
| Frontend auth | `AuthClient { signIn, signOut, getSession, onChange }`, `useAuth() -> { session: { email, accessToken } \| null, signOut }` | 6 | 8, 9, 12 |
| Top bar slots | `TopBar` renders the title slot, the search box, the actions slot and the menu slot; `PageHeader` portals its title and actions into the slots, and renders them inline when there is no bar | 8 | 9 |
| Theme | `localStorage["accountable-theme"]` holds `light`, `dark` or `system`; the page's `<html data-theme>` is `light` or `dark`; CSS variable names are listed in part 10's row | 9, 10 | 11 |

### 1. Repo, dependencies and deployment

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `alembic`, `psycopg[binary]` and `PyJWT[crypto]`. The case for each is under Risks. `python-dotenv` is already installed through `uvicorn[standard]`. |
| `package.json` | New scripts: `build` (builds the frontend), `start` (`uv run python -m backend.serve`, R70), `dev:test` (runs `scripts/dev-test.mjs`). `dev`, `seed`, `test` and `check` keep working as they are. |
| `package-lock.json`, `frontend/package.json` | Add `@supabase/auth-js` (sign-in, renewal and storage of the session) and `@radix-ui/react-dropdown-menu` (the user menu). |
| `scripts/dev-test.mjs` (new) | Starts the backend and the frontend in test mode with their own SQLite file, the way the end-to-end tests do, on a cross-platform spawn (no shell syntax for environment variables). For ui-check and for trying the app without Supabase. |
| `render.yaml` (new) | One `web` service on the free plan: Python runtime, build command (`uv sync --frozen`, `npm ci`, `npm run build`), start command (`npm start`), `healthCheckPath: /`, and `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` declared with `sync: false` so no value is in the file (R67). It sets neither `ACCOUNTABLE_TEST` nor `ACCOUNTABLE_TODAY`. |
| `.env.example` (new) | The three names with no values, and a line saying where each comes from in Supabase's dashboard. `.env` is ignored already, and the person creates it. |
| `.github/workflows/ci.yml`, `lefthook.yml`, `.gitleaks.toml` | Unchanged on purpose: CI needs no secrets (R71) and the allowlist stays as it is. |

### 2. Backend: start-up and sign-in

| File | Change |
|---|---|
| `backend/config.py` | Reads `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (a real environment variable wins over `.env`, loaded with `python-dotenv`, R69), `RENDER`, `PORT`. `database_url()` turns `postgresql://` into the psycopg form. In test mode it ignores all three settings. `missing_settings()` names what's missing. |
| `backend/auth.py` (new) | Checks the bearer token (R53): signature against the project's signing keys from `SUPABASE_URL/auth/v1/.well-known/jwks.json` (kept in memory, fetched again when a key ID is unknown, at most once a minute or five seconds after a failed fetch), expiry and audience `authenticated`. Returns `Person`, or raises 401 `{"error": "Sign in to continue."}`, or 503 when the keys can't be fetched. In test mode it also accepts `test:<email>`. The key provider is injectable, so tests never fetch anything. |
| `backend/api/common.py` | Adds `CurrentUser = Annotated[Person, Depends(current_user)]`, which also calls `users.directory.remember`. |
| `backend/api/testing.py` | Adds `POST /api/test/sign-in` (any email, password `test-password`; R57). It is the one route that needs no token. |
| `backend/main.py` | In `lifespan`: refuse to start when settings are missing (outside test mode) or when test mode and `RENDER` are both set; `connect`, then `has_tables`, `migrate`, and the sample data when the database had no tables (R68, R4). Puts the token check on every `/api` router. Mounts the built frontend (item below). **Hookup, Phase 2:** includes the search router once part 5 has written it. |
| `backend/static.py` (new) | Serves `frontend/dist` without a token, and answers any path that isn't `/api/...` and isn't a built file with `index.html` (R66). An unknown `/api/...` path is still a JSON 404. Does nothing when `frontend/dist` doesn't exist, so `npm run dev` and the tests are unaffected. |
| `backend/serve.py` (new) | `python -m backend.serve`: runs the migrations check, then uvicorn on `PORT` or 8000 (R70). |
| `backend/seed.py` | Uses `connect`; `python -m backend.seed` against Postgres asks for `yes` first (R4); sample rows have no `created_by` or `updated_by` (R72). |
| `backend/tests/conftest.py` | The `client` fixture sends `Authorization: Bearer test:tester@example.com` by default; adds an `auth_headers` helper, a key and token maker for the real-token tests, and an autouse check that fails any test taking a second or more. |
| `backend/tests/test_health.py`, `test_persistence.py` | `/api/health` now needs a token; `test_persistence.py` follows the new start-up calls. |
| `backend/tests/test_speed.py` | Sends the token. **Hookup, Phase 2:** adds `/api/search?q=...` to the calls timed against 1,000 organizations, 5,000 contacts and 2,000 deals. |
| `backend/tests/test_auth.py`, `test_routes_need_token.py`, `test_test_mode.py`, `test_config.py`, `test_startup.py`, `test_static.py`, `test_seed.py` (new and edited) | Listed under Proof. |

### 3. Backend: database and migrations

| File | Change |
|---|---|
| `backend/db/schema.py` | Adds `users` (text `id`, `email`, timestamps) and `created_by` and `updated_by` (nullable, text, foreign key to `users.id`, indexed) on the four tables. |
| `backend/db/engine.py` | `connect(url)` (Postgres with `pool_pre_ping`; SQLite with foreign keys on and the Unicode `lower` function registered), `has_tables`, `migrate`. `open_database(path)` stays as it is. `set_engine` also clears the user directory. |
| `backend/db/functions.py` (new) | `unicode_lower`, a SQL function that compiles to `lower(x)` on Postgres and to the registered Python function on SQLite. Table search (R8) keeps using `ilike`, so it behaves exactly as before. |
| `backend/db/migrate.py` (new) | Runs Alembic programmatically on an engine, with no `alembic.ini`. |
| `backend/migrations/env.py`, `script.py.mako`, `versions/0001_initial.py` (new) | One baseline migration that creates the five tables and their indexes, written by hand, with the same names as `schema.py`. |
| `backend/db/users.py` (new) | The `users` queries (add a person, change an email, load emails) and the directory. |
| `backend/db/common.py` | `stamps(new, by)` adds `created_by` and `updated_by`. |
| `backend/db/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Every insert, update and unlinking function takes `by`; every select that feeds a response includes `created_by` and `updated_by`, lists included. |
| `backend/db/pipeline.py`, `dashboard.py` | Only if their explicit column lists need `created_by` and `updated_by`; otherwise unchanged. |
| `backend/tests/test_migrations.py`, `test_users.py`, `test_db_attribution.py` (new) | Listed under Proof. |

### 4. Backend: who added it

| File | Change |
|---|---|
| `backend/services/deals.py` | Takes `by` on `create_deal`, `update_deal` and `move_deal` and passes it to everything it writes: the deal, the stage-change entry, the customer change and its entry (R30, R31, R56). |
| `backend/services/deletes.py` | Takes `by`, so the contacts and deals an organization's delete unlinks are attributed to the person (R56). `positions.py` is untouched: renumbering a column isn't a change to those deals. |
| `backend/api/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Each write route takes `CurrentUser` and passes `user.id`; marking a follow-up done counts as a change. |
| `backend/api/pipeline.py`, `dashboard.py` | Unchanged except where their responses need the new fields. |
| `backend/api/models.py` | `organization_out`, `contact_out`, `deal_out` and `activity_out` add `created_by` and `updated_by` as emails, from the directory. The request models stay as they are, so a request can't name a user. |
| `backend/tests/test_attribution.py` (new) | Listed under Proof. |

### 5. Backend: search

| File | Change |
|---|---|
| `backend/db/search.py` (new) | One query per kind: name contains the text under `unicode_lower`, `%` and `_` escaped, text trimmed; names that start with the text first, then alphabetical; 5 rows; contacts and deals also return their organization's name (R59, R60). |
| `backend/api/search.py` (new) | `GET /api/search?q=`; blank text returns three empty lists. |
| `backend/tests/test_search.py` (new) | Listed under Proof. |

### 6. Frontend: sign-in

| File | Change |
|---|---|
| `frontend/src/lib/auth.ts` (new) | The `AuthClient` interface; the Supabase client over `@supabase/auth-js` (session in `localStorage`, renewal before expiry; R51); the test client, which posts to `/api/test/sign-in` and keeps its token under its own `localStorage` key; `createAuthClient()` picks one from two build-time flags. |
| `frontend/src/lib/AuthProvider.tsx` (new) | Holds the session and offers `useAuth`. A 401 from the API ends the session. `signOut` calls the client, clears the TanStack Query cache and shows the sign-in screen (R54). |
| `frontend/src/pages/SignInPage.tsx`, `SignInPage.css` (new) | The sign-in screen (R50, R52): fields, messages, "Signing in" state, focus on the first field. |
| `frontend/src/App.tsx` | Takes an optional `auth` prop (tests pass a fake). Wraps the routes in `AuthProvider` and shows `SignInPage` for every address when signed out, then the same address once signed in (R51). |
| `frontend/src/lib/api.ts` | Sends `Authorization: Bearer <token>` with every call; calls back on 401; 503 gets the message from R53. |
| `frontend/vite.config.ts` | `define`s three constants from the settings: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and whether `ACCOUNTABLE_TEST` is `1`. It names only these, so no other variable in `.env` reaches the browser. Vitest's `testTimeout` is 1,000 ms. |
| `frontend/src/test/render.tsx`, `setup.ts` | `renderApp` and `renderWithProviders` pass a fake signed-in `AuthClient` by default, with an option for signed out. |
| `frontend/src/lib/auth.test.ts`, `AuthProvider.test.tsx`, `SignInPage.test.tsx`, `api.test.ts` (new and edited) | Listed under Proof. |

### 7. Frontend: who added it

| File | Change |
|---|---|
| `frontend/src/lib/types.ts` | `created_by` and `updated_by` on the four record types. |
| `frontend/src/lib/format.ts` | `addedLine` and `changedLine`: "Added by {email} on {date}", "Last changed by {email} on {date}", "Sample data" when there's no user (R56). |
| `frontend/src/components/Attribution.tsx`, `Attribution.test.tsx` (new) | The muted line for a record page and the small "by" text for a timeline entry. |
| `frontend/src/components/RecordPage.tsx` | `RecordHeader` takes the record and shows the line under the key details. |
| `frontend/src/components/Timeline.tsx` | Each entry shows who added it. |
| `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx` | Pass the record to `RecordHeader`. |
| `frontend/src/test/fixtures.ts` | The new fields on the sample records. |
| `frontend/src/pages/organizations.test.tsx`, `contacts.test.tsx`, `deals.test.tsx` | Add the attribution checks. |

### 8. Frontend: top bar and search

| File | Change |
|---|---|
| `frontend/src/components/TopBar.tsx`, `TopBar.css` (new) | The bar: title slot, search box, actions slot, menu slot (R58; `look-and-feel.md` Shell). **Hookup, Phase 3:** mounts `UserMenu` in the menu slot. |
| `frontend/src/components/Shell.tsx` | Renders `TopBar` above the page's content. |
| `frontend/src/components/PageHeader.tsx` | Puts the title and actions into the bar's slots; the subtitle stays in the page. Without a bar it renders as it does today, so a page tested alone still works. Record pages have no `PageHeader`, so their bar has no title and no main action. |
| `frontend/src/components/GlobalSearch.tsx`, `GlobalSearch.css` (new) | The box and its dropdown, as an ARIA combobox: a short pause, the grouped results, the highlighted row, Down, Up, Enter, Escape and Tab (R58 to R61). Typing again discards a slower earlier answer. |
| `frontend/src/hooks/search.ts` (new) | The query for `GET /api/search`. |
| `frontend/src/components/GlobalSearch.test.tsx`, `TopBar.test.tsx` (new) | Listed under Proof. |

### 9. Frontend: user menu

| File | Change |
|---|---|
| `frontend/src/components/UserMenu.tsx`, `UserMenu.css` (new) | The initials button and the Radix dropdown: email, Light, Dark and System with a check, Sign out (R55, R62; `accounts.md` Screens). |
| `frontend/src/lib/theme.ts` (new) | `getTheme`, `setTheme` (writes `localStorage`, sets `data-theme`) and a listener that follows the device's setting while the choice is System (R62 to R64). |
| `frontend/index.html` | A small inline script that sets `data-theme` from `localStorage` and the device before the first paint (R63). |
| `frontend/src/main.tsx` | Imports `lib/theme`, so System follows the device on the sign-in screen too. |
| `frontend/src/components/UserMenu.test.tsx`, `lib/theme.test.ts` (new) | Listed under Proof. |

### 10. Frontend: theme styles

| File | Change |
|---|---|
| `frontend/src/lib/palette.ts` (new) | Both themes' colors in one place, from the spec's Dark theme table (R65). |
| `frontend/src/styles/tokens.css` | The light variables, plus `[data-theme="dark"]` overrides that mirror `palette.ts`. New variables: `--stage-<stage>-color`, `--stage-<stage>-fill`, `--stage-<stage>-ink`, `--chart-grid`, `--chart-axis`, `--link`, `--alert-text`, `--tint-raspberry`, `--tint-marigold`, and the existing ones. Part 11 uses these names. |
| `frontend/src/styles/global.css` | The 28 lines with hard-coded colors use variables; the `.page-head` rules go, since the top bar replaces them. |
| `frontend/src/lib/palette.test.ts`, `no-hard-coded-colors.test.ts` (new) | Listed under Proof. |

### 11. Frontend: theme in components and charts

| File | Change |
|---|---|
| `frontend/src/lib/stages.ts` | `color`, `fill` and `ink` become the CSS variables from part 10, so a stage looks right in both themes. |
| `frontend/src/components/Chips.tsx` | Chips use the variables. |
| `frontend/src/features/dashboard/ActivityTimeline.tsx`, `DealsWonChart.tsx`, `Funnel.tsx`, `LostPanel.tsx`, `PipelineByStage.tsx`, `RevenueChart.tsx`, `HeroPanel.tsx` | Chart series, grid lines, axes and labels use the variables; the funnel's Won band is Sea Mist in dark. |
| `frontend/src/features/pipeline/Board.tsx`, `Column.tsx`, `DealCard.tsx`, `SummaryBar.tsx` | Column headers, cards, tints and the late outline use the variables. |
| `frontend/src/pages/DealsPage.tsx` | The one hard-coded color goes. |
| `frontend/src/lib/stages.test.ts` (new) | Every variable `stages.ts` names exists in both themes of `tokens.css`. |

### 12. End-to-end tests

| File | Change |
|---|---|
| `e2e/fixtures.ts` | Signs the browser in before each test (test sign-in, a default person, an option for signed out or a named person); `Api` sends the token; the console check allows only the browser's own log of a refused request, and only in tests that ask for it (R7); a guard that fails the test if any request leaves the machine (R71); a helper that checks text contrast on a screen (R65). |
| `e2e/playwright.config.ts` | Backend and frontend both start in test mode. The backend gets deliberately bad `DATABASE_URL` and `SUPABASE_URL` values, so any use of them fails the run. Readiness is checked on `/api/health`, which now answers 401 once it's up. |
| `e2e/auth.spec.ts`, `attribution.spec.ts` (new, Phase 1) | Listed under Proof. |
| `e2e/search.spec.ts` (new, Phase 2) | Listed under Proof. |
| `e2e/menu.spec.ts`, `theme.spec.ts` (new, Phase 3) | Listed under Proof. |
| `e2e/start.spec.ts` and the ten other existing specs | Unchanged. They must pass as they are, signed in by the fixture. |

### 13. Docs and agents

| File | Change |
|---|---|
| `docs/STATUS.md` | What's done, how to run it (`.env`, `npm run dev`, `npm run dev:test`, `npm run build` and `npm start`) and where the build differs from this plan. |
| `AGENTS.md`, `CLAUDE.md` | Install, run and settings: the three settings, test mode, the new scripts, and that `npm run dev` needs `.env` and the internet. |
| `docs/TECH_STACK.md` | Supabase, Postgres, Render and migrations replace "local SQLite, runs locally". |
| `.claude/agents/ui-check.md` | Runs against `npm run dev:test`, signs in with the test sign-in, reads `docs/specs/`, and checks both themes. |
| `.claude/agents/reviewer.md` | Reads the area files in `docs/specs/` the change touches. |
| `docs/spec.md`, `docs/specs/*.md` | Only if the build shows a line is wrong. Such a change is named in `docs/STATUS.md`. |

## Order of work

Three phases, each ending on a gate: `npm run check` passes, and the phase's success criteria are shown. Inside a phase, the numbered steps can run in parallel unless a step says it needs another.

### Before anything

You need to do these, because the agents can't (`.env` is off limits to them, and an agent can't make accounts):

1. Create the Supabase project. In Authentication, turn on asymmetric signing keys if they aren't on (see Risks), and add the team's users in the dashboard.
2. Create `.env` with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Use Supabase's pooled connection string (see Risks). `.env.example` shows the names.
3. Create a Render account and connect the repo, when Phase 1 reaches the deploy step.

### Phase 1: sign-in and the database

Covers R4, R50 to R57, R66 to R72 and success criteria 1, 2, 3 and 6.

1. **Measure the baseline.** `uv run pytest --durations=20` and `npm run test:web`. Today the slowest backend test is 0.69 s, so there's little room under the one-second limit. The agents know which tests to watch.
2. **Part 1 adds every dependency** for all three phases and updates the lock files. Nothing else starts until `uv sync` and `npm install` succeed.
3. **Part 3: database and migrations.** Schema, `users`, `connect`, `migrate`, `unicode_lower`, the directory, `stamps(by)`, and the `by` parameters. It's built against the Interfaces table, so parts 2 and 4 can start at the same time.
4. **Part 2: start-up and sign-in** (needs part 3's `connect` and `migrate`): config, `auth.py`, the token check on every router, test sign-in, static serving, `serve.py`, seed, `conftest.py`. At this point every existing pytest test runs signed in.
5. **Part 4: who added it** (needs part 2's `CurrentUser` and part 3's `by`).
6. **Part 6: frontend sign-in.** After this, every existing Vitest test runs against a fake signed-in session.
7. **Part 7: frontend attribution** (needs part 4's response shape, which is fixed in the Interfaces table, so it can start with a mocked API).
8. **Part 12: end-to-end foundation.** The fixtures and config first; the 11 existing specs must pass unchanged; then `auth.spec.ts` and `attribution.spec.ts`. The sign-out test comes in Phase 3, because the menu holds Sign out.
9. **Part 1 again: deployment.** `render.yaml`, `.env.example`, the scripts. Then `npm run build` and `npm start` on this computer.
10. **Gate, by hand.** With your `.env`: `npm run dev`, sign in as a real Supabase user, check the sample data loaded into Supabase, add a record and see "Added by" with your email. Then `npm run build`, `npm start` and do it again (success criterion 6). **Do this before Phase 2**: it finds the Supabase problems in Risks while they're cheap. Finally `npm run check`, with and without `.env` present.

### Phase 2: search

Covers R58 to R61 and success criterion 4.

1. **Part 5: backend search**, built on `unicode_lower` from Phase 1.
2. **Hookup, part 2:** `main.py` includes the search router; `test_speed.py` times it.
3. **Part 8: top bar and search** (can start at the same time as step 1, against the mocked API). `TopBar` is mounted with the title, search and actions slots; the menu slot stays empty until Phase 3.
4. **Part 12:** `search.spec.ts`.
5. **Gate.** `npm run check`. By hand against Supabase: search by part of a name, in capitals, with an accented name, from the dashboard and from a record page.

### Phase 3: the user menu and the theme

Covers R55, R62 to R65 and success criterion 5.

1. **Part 10: theme styles** first, since part 11 uses its variable names. The palette and its tests come before the CSS is converted.
2. **Part 11: theme in components and charts** (needs part 10's variables).
3. **Part 9: user menu and theme** (independent of 10 and 11 until the styles land).
4. **Hookup, part 8:** `TopBar` mounts `UserMenu` in the menu slot.
5. **Part 12:** `menu.spec.ts` (including sign out) and `theme.spec.ts`.
6. **Part 13: docs and agents**, once the behavior has settled.
7. **Gate, by hand.** `npm run check`. Every screen in light and dark, with the console open, then ui-check against `npm run dev:test`. `npm run build` and `npm start` once more against Supabase.

### After the build

Review against `docs/REVIEW.md` with the reviewer agent, fix what it finds, then `docs/IMPROVE.md`, then the merge, as in the earlier changes.

## Risks

| Risk | What could go wrong | What the plan does |
|---|---|---|
| **Supabase's signing keys** | Checking the token needs the project's public keys. A project still on the legacy shared secret has no public keys, and the backend, which has only the three settings, couldn't check anything. | Before step 3 of Phase 1, open `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`. If it lists no keys, enable the new signing keys in the dashboard. If that isn't possible, the plan stops there and asks, because the fallback (asking Supabase to check each token) changes R53. |
| **Connecting to Postgres from Render** | Supabase's direct connection address may be reachable only over IPv6, which Render's free plan may not do. A pooler in transaction mode also breaks the driver's prepared statements. | Use the pooled connection string. `connect` turns off prepared statements for it, adds `pool_pre_ping`, and keeps the pool small. Found by the Phase 1 gate, not in production. |
| **The test sign-in reaching production** | Test mode accepts tokens anyone can write. If it were on in production, the app would have no sign-in. | Test mode ignores the three settings and refuses to start when `RENDER` is set. `render.yaml` never sets it. `test_test_mode.py` proves both, and `test_routes_need_token.py` proves that outside test mode no test route or token works. |
| **Everything depends on being signed in** | A mistake in the test helpers would break hundreds of tests at once, not one. | The helpers are the first thing parts 2 and 6 finish, and the Phase 1 gate runs the full suite before anything else is added. |
| **The one-second limit on unit tests** | The slowest pytest test today takes 0.69 s. Alembic, key generation and the extra `users` writes could push tests over, and CI is much slower than this computer. | `conftest.py` and Vitest's `testTimeout` fail any test at one second. Unit tests build tables from the table definitions, not from migrations; only `test_migrations.py` runs Alembic, once, on SQLite. Tokens use one key made once per session. If an old test goes over, it's made faster, not exempted. |
| **Postgres is never tested automatically** | CI and the tests use SQLite. A migration, a type or `ilike` could behave differently on Postgres. | `test_migrations.py` compares the migration's tables with the table definitions. Only portable column types are used. The Phase 1 and Phase 2 gates run the real thing against Supabase by hand, and `docs/STATUS.md` says so. |
| **Case-folding differs between databases** | SQLite's `lower()` only handles A to Z, so "josé" wouldn't find "JOSÉ" there but would on Postgres (R59). | `unicode_lower` compiles to the same Unicode folding on both. Registering it replaces nothing: table search keeps `ilike`. It's tested with accents, and timed in `test_speed.py` with 5,000 contacts, since a Python function runs per row on SQLite. |
| **Dark mode misses a color** | One hard-coded color is dark text on a dark panel. Recharts takes colors as attributes, and variables inside SVG attributes need checking. | One palette, a test that mirrors it into `tokens.css`, a test that fails on any hard-coded color left in `src/`, a contrast sweep in Playwright, and the by-hand pass in both themes. If SVG attributes don't resolve variables in Chrome, the charts read them with `getComputedStyle` instead. |
| **The contrast sweep is noisy** | A script that measures text against backgrounds can flag gradients, images or text over transparent layers. | It only checks elements with their own visible text, against the nearest opaque background; known false positives are listed in the test with the reason, not switched off. |
| **Time zone** | Render runs in UTC. "Today", due and late shift by a day for people away from UTC, near midnight (Rule 4). | Accepted for this change, as the spec says. A time-zone setting would be a later change. |
| **Render's build** | The Python runtime may not include Node, or `uv` may not be on its start path, so `npm run build` or `npm start` could fail. The free plan sleeps and takes about a minute to wake. | Found at the first deploy in Phase 1 step 9. If Node is missing, the build installs it first or the service uses a Docker runtime, and `render.yaml` changes with it. The wake-up delay is described in `deployment.md` (R66). |
| **A secret in the repo** | A key-shaped test token or `test-password` could trip gitleaks, and the temptation is to widen the allowlist. | Test keys are generated when the tests run and never written to a file. `.gitleaks.toml` is not touched without asking. Only `.env.example` names the settings, with no values. |
| **`.env` leaking into the browser** | Reading `.env` for the frontend could hand a secret such as a service key to every visitor. | `vite.config.ts` defines the two public values by name and nothing else. A test builds the frontend with a fake `SUPABASE_SERVICE_ROLE_KEY` set and checks it isn't in `dist/`. |
| **Playwright and a 401 readiness check** | `/api/health` now needs a token, so Playwright's wait-for-server check sees 401. It treats 401 as "up", but only from memory. | Checked in the first end-to-end run; if not, the check moves to a public path in test mode. |
| **Parts that wait for each other** | Parts are independent in files but not in time: part 4 needs part 3's signatures, part 11 needs part 10's names. | The Interfaces table and part 10's variable list are the contract, and the phase steps say what waits. Three hookups are listed by name, and each is made by the part that owns the file. |

### New dependencies

The intent allows none without a case. These are the five, and the reason each can't be avoided.

| Dependency | Why it's needed | Why not write it |
|---|---|---|
| `alembic` | Versioned migrations that run at start-up on SQLite and Postgres (R68). | The standard tool for SQLAlchemy, and the spec calls for migrations; a hand-made version table and runner is code to get wrong. |
| `psycopg[binary]` | The Postgres driver SQLAlchemy needs for Supabase (R3). | There's no way to talk to Postgres without one. The binary build avoids compiling on Render and on Windows. |
| `PyJWT[crypto]` | Checks the token's signature and expiry against Supabase's keys (R53). `[crypto]` brings `cryptography`, which the tests also use to make a test key. | Signature checking is security code, so it shouldn't be written from scratch. |
| `@supabase/auth-js` | Signs in, stores the session, and renews it before it ends (R51). It's Supabase's auth part alone, not the whole `supabase-js`. | Renewal, storage and the races between tabs are easy to get wrong. |
| `@radix-ui/react-dropdown-menu` | The user menu's keyboard, focus and radio behavior (R55). The app already uses Radix for its dialogs and popovers. | A menu with correct focus return and arrow keys is a lot of accessibility code. |

The search dropdown is built by hand, since it must keep focus in the text box, which a popover wouldn't.

## Proof

Each test file is named without its extension. A unit test that takes a second or more fails the run, and a test that makes a network call fails it too. The requirement numbers are the ones each test proves.

### Unit tests: backend (pytest)

| Test | What it proves | Requirements |
|---|---|---|
| `test_auth` | A good token gives the person; an expired token, a token signed with another key, a wrong audience, a token with no email, a missing header and a malformed one each give 401 `Sign in to continue.`; an unknown key ID triggers one refetch, and no more than one a minute however many arrive; a failed fetch is retried only after a pause; unreachable keys give 503; the person is taken from the token even when the request names another in a header, a query or a body; a test token is refused outside test mode. | R53, R57 |
| `test_routes_need_token` | The test walks every route the app has under `/api` and checks that each one answers 401 without a token, so a route added later can't be left open. It also checks the list isn't empty and that outside test mode no `/api/test/*` route exists. | R53, criterion 2 |
| `test_test_mode` | Test sign-in accepts only `test-password`; test mode ignores `DATABASE_URL` and the Supabase settings (bad values set, no connection attempted); the backend refuses to start with `RENDER` set; `/api/test/*` exist only in test mode. | R57, R71 |
| `test_config` | Missing settings are named; a real environment variable beats `.env`; `postgresql://` becomes the psycopg URL. | R69 |
| `test_startup` | A database with no tables gets its tables and then the sample data; one with tables isn't filled again; a failing migration stops start-up naming the migration. | R4, R68 |
| `test_static` | Built files are served with no token; an unknown path gets `index.html`; an unknown `/api/...` path gets a JSON 404 and not the page; with no `dist` folder nothing is mounted. | R66 |
| `test_health`, `test_persistence` | `/api/health` needs a token; data survives reopening; a new database is seeded on start. | R3, R4, R53 |
| `test_seed` | Sample rows have no `created_by` or `updated_by`; the Postgres reset asks for `yes` and does nothing without it. | R4, R72 |
| `test_migrations` | Migrating an empty SQLite database gives the same tables, columns, nullability, foreign keys and indexes as the table definitions; a second run changes nothing. | R68 |
| `test_users` | A person is added on first sight; a changed email is updated; the directory reloads for an unknown ID; sample data resolves to `None`. | R56 |
| `test_db_attribution` | Insert sets both fields; update keeps `created_by` and changes `updated_by`; `by=None` leaves both empty; every select that feeds a response returns them, lists included. | R56 |
| `test_attribution` | Over the API, create and update on each of the four records, moving a card, marking a follow-up done, the stage-change entry, the contact who becomes a customer and the unlinking when an organization is deleted are all attributed to the signed-in person; renumbering a column isn't; responses carry emails; sample records show `null`; a `created_by` in a request body is ignored. | R56, criterion 3 |
| `test_search` | Finds each kind by part of a name in any case, with accents ("josé" finds "JOSÉ"); `%` and `_` are plain characters; ends of the text are trimmed; only names count (an email doesn't match); names that start with the text come first, then alphabetical; at most 5 per kind; empty kinds come back empty; a blank text returns nothing; contacts and deals carry their organization's name; 401 without a token; the same answers on SQLite as the rules require of Postgres. | R59, R60, criterion 4 |
| `test_speed` (edited) | Every call, search included, is under 300 ms with 1,000 organizations, 5,000 contacts and 2,000 deals. | R5 |
| The existing 162 tests | Pass unchanged but for the token header, which `conftest.py` adds. | Criterion 2 ("everything works as before") |

### Unit tests: frontend (Vitest)

| Test | What it proves | Requirements |
|---|---|---|
| `auth.test` | The Supabase client signs in, keeps and renews the session (with `auth-js` mocked); wrong password and no connection give the two messages from R52; the test client signs in through `/api/test/sign-in`. | R51, R52, R57 |
| `AuthProvider.test` | Signed out, every route shows the sign-in screen and nothing else; signing in shows the address that was opened; a 401 from the API ends the session; signing out calls the client and clears the cache. | R50, R51, R54 |
| `SignInPage.test` | Both fields are required before anything is sent; the button reads "Signing in" and can't be pressed twice; Enter submits; the first field has focus; both error messages show. | R50, R52 |
| `api.test` (edited) | The token goes with every method; 401 and 503 are handled; the existing cases still pass. | R53 |
| `Attribution.test`, the three record-page tests | "Added by", "Last changed by" only when changed, "Sample data" when there's no user, and the timeline's "by". | R56, criterion 3 |
| `GlobalSearch.test` | Nothing before typing; one request after the pause; groups in order with the organization's name beside contacts and deals; "No match for 'xyz'."; Down and Up across groups, Enter opens, Escape closes and keeps the text, Tab closes; click opens the record and closes the dropdown; a slow earlier answer doesn't replace a newer one; the roles screen readers need. | R58 to R61 |
| `TopBar.test` | The title and actions of a page appear in the bar; a page rendered without a bar shows them inline; a record page's bar has the search and no title. | R55, R58 |
| `UserMenu.test` | Initials for `jane.doe@x.com` (JD), `sumilang@x.com` (SU) and `a-b_c@x.com` (AB); opens by mouse, Enter and Space; shows the email; the chosen theme is checked; choosing one applies it and closes; Sign out signs out; Escape closes and focus returns to the button. | R55, R62 |
| `theme.test` | The default is System; a stored choice is read, and an invalid one falls back to System; `setTheme` writes `localStorage` and `data-theme`; System follows a change of the device's setting while open; the inline script in `index.html` sets the same attribute as `getTheme`. | R62 to R64 |
| `palette.test` | Every text and non-text pair in the spec's Dark theme table has at least the contrast the spec gives (4.5:1 and 3:1); `tokens.css` holds exactly the palette's values in both themes. | R65 |
| `no-hard-coded-colors.test` | No hex color or `rgb(...)` is left in `src/` outside `palette.ts` and `tokens.css`. | R65 |
| `stages.test` | Every variable `stages.ts` names exists in both themes. | R65 |
| The existing 107 tests | Pass unchanged, signed in by the helper. Coverage stays at 80% or more. | R1 to R49 |

### End-to-end tests (Playwright, Chrome)

Each test fails on any console error or warning (R7) and on any request that leaves the machine (R71). The backend runs with bad `DATABASE_URL` and `SUPABASE_URL` values, so any use of them fails the run.

| Test | What it proves | Requirements |
|---|---|---|
| `auth` (Phase 1) | Signed out, the dashboard, Pipeline, Deals, a deal's page and an unknown address each show only the sign-in screen; the tests then call every route in the API table without a token and get 401; signing in lands on the address that was opened; a refresh keeps the session; a wrong password shows its message; an ended session returns to the sign-in screen. | R50 to R53, criterion 2 |
| `attribution` (Phase 1) | Sample records show "Sample data"; a record added by one person shows "Added by" with their email; the same record, edited by a second person, also shows "Last changed by" with theirs; a logged activity, a stage change and the contact who becomes a customer on Won are attributed. | R56, R72, criterion 3 |
| The 11 existing specs | Pass unchanged. | Criterion 2 |
| `search` (Phase 2) | Typing part of an organization, a contact and a deal in lower and upper case finds each under its group; the box is on the dashboard, a table and a record page; arrow keys and Enter open a result; a click opens one; "No match" shows for nonsense; the tables' own search boxes still filter their rows. | R58 to R61, criterion 4 |
| `menu` (Phase 3) | The initials show in the bar; the menu shows the email, the three themes and Sign out; keyboard use works; Sign out returns to the sign-in screen and a refresh stays there. | R54, R55 |
| `theme` (Phase 3) | With the device in dark and light, System follows it, including a change while the app is open; choosing Dark then reloading, then signing out and in again, keeps it; choosing Light on a dark device is light; every screen and dialog in dark has no console errors, the dark page and panel colors, and passes the contrast sweep. | R62 to R65, criterion 5 |

### By hand, at each gate

- **Phase 1:** sign in with a real Supabase user; the sample data is in Supabase; a new record shows your email; `npm run build` and `npm start` do the same on port 8000. Then `npm run check` once with the settings in `.env` and once without.
- **Phase 2:** search against Supabase, from three different screens.
- **Phase 3:** every screen, dialog and chart in both themes, with the console open; ui-check in both; the built app against Supabase once more; and the first deploy to Render, signing in at its `onrender.com` address.

### The success criteria

| Criterion | Proved by |
|---|---|
| 1. `npm run check` passes and never touches Supabase | `test_test_mode`, the bad settings and the network guard in the end-to-end tests, and running it with and without `.env` at the Phase 1 gate |
| 2. Signed out, every page shows the sign-in screen and every API route refuses; signed in, everything works as before | `test_routes_need_token`, `AuthProvider.test`, `auth`, and the existing tests passing as they are |
| 3. Every record and activity shows who added it | `test_attribution`, `Attribution.test`, `attribution` |
| 4. Search finds each kind by part of a name, in any case | `test_search`, `GlobalSearch.test`, `search` |
| 5. The theme is remembered, System follows the device, dark meets the contrast rules | `theme.test`, `palette.test`, `theme`, and the by-hand pass |
| 6. The built app runs on this computer the way Render runs it, against Supabase | `test_static`, `test_startup`, and the by-hand gates in Phases 1 and 3 |
