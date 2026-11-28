# Status

The Accountable MVP is built (branch `mvp`): a sales CRM for one person, with a dashboard, pipeline board, and tables and record pages for deals, contacts and organizations.

## How to run it

You need Node 24 or later (Node 26 LTS is installed), uv, and Google Chrome for the end-to-end tests.

1. `npm install` and `uv sync` (again after pulling or switching branches).
2. `npm run dev`, then open http://localhost:5173. The first start creates `data/accountable.db` and fills it with the sample data.
3. `npm run seed` resets the data to the sample data at any time. It works while the app is running; refresh the browser afterwards.
4. `npm test` runs every test: Vitest, pytest and Playwright, with unit test coverage of at least 80%. The end-to-end tests use their own servers and database, so they don't touch your data and can run while `npm run dev` is running.
5. `npm run check` runs every check and then `npm test`; `npm run check:quick` skips the end-to-end tests; `npm run format` fixes the formatting. The checks need gitleaks installed.

## Done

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

## Next

- **Use it by hand** (success criteria 7 and 9): every section and action in a real browser, each screen against mockup B and the brand, with the browser's console open.
- Write `docs/REVIEW.md` from the course's policy and have a fresh session review the branch (Week 1 Day 3, Deploy).
