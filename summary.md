# Summary of the Accountable repo

This summary covers every file on `main`, plus the uncommitted changes in the working tree as of 27 Nov 2026.

## What the repo is

It's the course repo for Ed Donner's Udemy course "AI SDLC: The AI-Native Software Engineer in the Agentic Era". The course runs for ten days over two weeks. The project throughout is **Accountable**, a business management system. It starts as a sales CRM for one person and grows into a Business OS with ERP.

`main` has no application code. It holds the documents that drive the build, the course guides and the work students have shared. Each day's build is done by a coding agent, and Ed's finished version for each day is on its own `weekNdayN-end` branch.

## Layout

| Path | What it is |
|---|---|
| `README.md` | The course's own guide: four ways to take the course, Ed's branch for each day, how to share work, and an outline of each day. Leave it as it is. |
| `AGENTS.md` | A short index for coding agents that points to `docs/`. Says to update `docs/STATUS.md` when a piece of work is finished. |
| `CLAUDE.md` (untracked) | `@AGENTS.md`, plus notes on the planned stack, the commands and the git conventions. |
| `docs/intent.md` | The intent for the MVP (see below). |
| `docs/TECH_STACK.md` | The stack, the npm scripts and how testing works. |
| `docs/STATUS.md` | Says only "The project has not yet started." |
| `docs/BRAND.md` | Deleted in the working tree. Its content now lives in `.claude/skills/brand/SKILL.md`. |
| `course/SETUP.md` | Installing VS Code, Git, Node 24+, uv and Chrome, then cloning the repo. |
| `course/coding_agents/*.md` | The Week 1 Day 2 setup in 11 steps for each of Claude Code, Codex, Copilot, Cursor, OpenCode, Pi and Antigravity CLI. |
| `course/for_agents/` | Guides written for the coding agent: the course overview, the git workflow, and a guide for each week with "watch out for" notes. |
| `course/instructions/` | Every prompt and commit for W1D3 to W1D5 and W2D1 to W2D5. |
| `course/cheap_llm_instructions/` | The same days for cheap or free models, with a smaller build. |
| `course/check_supabase.py` | A uv script that checks the Supabase settings in `.env` for W1D5 without printing any secret. |
| `community_contributions/` | Students' shared documents, one folder each (see below). |
| `assets/accountable.jpg` | The README's header image. |
| `.gitignore` | Ignores env files, Node and Python build output, local databases, Playwright output, `.claude/settings.local.json` and `.claude/worktrees/`. |

## The product: the MVP intent

The problem: a small business tracks customers and sales in spreadsheets, inboxes and people's heads.

The MVP is a sales CRM for one person on their own computer, described as "a private Salesforce". It should feel sharp, modern and professional.

- **Five sections:** a Dashboard, Organizations, Contacts, Deals and a Pipeline.
  - The **Dashboard** is the landing page, and the intent asks for it to be "visually stunning". It needs at least a line chart, a bar chart and a visual of the pipeline. It shows deals and revenue won by month, the open pipeline, expected revenue (value × probability), a sales funnel, recent activity, and follow-ups that are upcoming or overdue.
  - The **Pipeline** is a drag-and-drop board with one column per stage. Dropped cards keep their position, totals update as soon as a card moves, a deal can be added straight into a column, and late deals stand out.
  - Every **table** has search, sortable headings, add, edit and delete. Deleting asks first and says what happens to the linked records.
- **Four kinds of record:**
  - Organization
  - Contact, with a status of lead, qualified or customer
  - Deal, with a stage (New, Qualified, Proposal, Negotiation, Won or Lost), a value in USD, a probability and a close date
  - Activity, which is a note, call or email, with an optional follow-up
- **Stage changes:** each stage has a default probability, and a probability set by hand is kept until the stage changes. Every change of stage writes a timeline entry such as "Moved from Proposal to Negotiation".
- **Sample data** is realistic, so every screen looks full on the first run. One command resets it.
- **Constraints:**
  - One command starts the app on Mac, Linux and Windows.
  - It works with no internet connection.
  - Every change is kept.
  - It's light mode only, for a laptop or desktop.
- **Left out of the MVP:** sign-in, dark mode, a phone layout, AI, integrations, other currencies, reports beyond the dashboard, tags and custom fields, changing the stages, and import or export.
- **There are 8 success criteria.** The last one requires a person to use the app end to end in a real browser with no console errors. Passing tests alone isn't enough.

## Tech stack

- **Frontend:** `frontend/`, React + Vite + TypeScript on Node 24+, as an npm workspace of the root `package.json`.
- **Backend:** `backend/`, Python 3.12 FastAPI managed by uv, with `pyproject.toml` and `uv.lock` at the root. It uses SQLite through SQLAlchemy Core with no raw SQL and serves a JSON API. It seeds sample data when the database is new.
- **Libraries:** prefer mature ones (tables, charts, drag and drop) over hand-rolled code.
- **Commands** are root npm scripts:
  - `npm run dev`
  - `npm test`, which runs Vitest, pytest and Playwright against the installed Chrome, on a database of its own
  - `npm run seed`
  - From W1D4: `npm run check` and `check:quick`
- **Later:** Supabase for sign-in and Postgres, and Render for hosting.

## Brand (the `brand` skill)

- **Fonts** from Google Fonts:
  - Instrument Sans for headings and body
  - Instrument Serif for accents
  - JetBrains Mono for code, numbers and identifiers
- **Colors:**
  - Sea Green `#06D6A0` is the primary
  - Marigold `#FFC145` is the secondary
  - Coral `#F78C6B` is the tertiary
  - Cerulean `#118AB2` is for information
  - Raspberry `#EF476F` is for highlights and alerts
  - Midnight `#073B4C` is the ink on light backgrounds, and Sea Mist `#CDD8DB` on dark
- **Series order:** Sea Green, Marigold and Coral first, then Cerulean, then Raspberry.
- **Surfaces:**
  - Light mode is `#F0F4F5` with white panels, and dark mode is `#04232E` with black panels.
  - Panels are rounded with no outline.
  - Sea Green and Marigold are too bright for small text, so they're darkened or lightened for it.
- **Avoid** borders on one edge of a panel, a line across the top of the page, and heavy gradients.
- **Tone:** plain business English, no exclamation marks, money always with its currency, and no "LLM smells".

## The method: six stages per change

Each change gets its own branch and goes through Anthropic's AI-native SDLC. The student commits at the end of each stage with a set message, such as `"Plan: intent.md agreed"`.

1. **Plan:** the agent interviews the student and updates the intent.
2. **Design:** the agent writes `spec.md` and lists its concerns. On W1D3 it also makes three HTML mockups, and the student picks one.
3. **Build:** the agent writes `plan.md` with four sections: Files that change, Order of work, Risks and Proof. The student questions it. Then a fresh session implements it.
4. **Test:** `npm test` (later `npm run check`), a visual comparison with Playwright (later the `ui-check` subagent), then the student checks it by hand.
5. **Deploy:** a review against `docs/REVIEW.md` in a fresh session (later the `reviewer` subagent, with an optional second review by Codex), fixes for the Important findings, `docs/IMPROVE.md` (from W1D4), then the merge.
6. **Maintain:** the student uses the app and adds ideas to `docs/STATUS.md`.

How the docs change over the course:

- **W1D4:** the intent and plan move into `docs/changes/<branch>/`, and `docs/spec.md` becomes the description of the whole product. The student writes `docs/STANDARDS.md` by hand.
- **W1D5:** the spec is split into a summary in `docs/spec.md` and one file per area in `docs/specs/`.

## The ten days

| Day | Topic | Build | Ed's branch |
|---|---|---|---|
| W1D1 | The AI SDLC | None (theory) | none |
| W1D2 | Coding agents crash course | Setup: permissions, Playwright MCP, brand skill, frontend-design plugin | `week1day2-end` |
| W1D3 | Anthropic AI-SDLC | The MVP on branch `mvp`. Fork the repo first, and share your docs in a PR at the end of the day | `week1day3-end` |
| W1D4 | Harness engineering | `npm run check` (Prettier, ESLint, ruff, a complexity limit of 15, tsc, ty, gitleaks, 80% coverage), lefthook, agent hooks, GitHub Actions CI. Then dark mode | `week1day4-end` |
| W1D5 | Subagents and agent teams | The `reviewer` and `ui-check` subagents. Sign-in and Postgres on Supabase, search, a user menu, and deployment to Render | `week1day5-end` |
| W2D1 | AI SDLC in industry | None. AWS AI-DLC v2 and a git worktree demo | none |
| W2D2 | Deliver as a team | Prepare `main`, then products and company settings built in parallel worktrees, then merge | `week2day2-intents`, `-end` |
| W2D3 | Large codebases, security, testing | Quotes, invoices and bills in parallel. A flaky test traced to a race. One Money section, a review, a refactor and a cash flow chart | `week2day3-intents`, `-merged`, `-end` |
| W2D4 | Cloud agents, software factory | GitHub Actions agents build the double-entry books, then P&L, the balance sheet, the journal, aged balances and quote to invoice | `week2day4-books`, `-end` |
| W2D5 | Capstone | An AI Copilot through OpenRouter that calls the app's own API, confirms before any change and treats record text as untrusted. The assignment is a CRM import | `week2day5-end` |

The optional extras are in separate repos: `accountable-status` (AWS AI-DLC), `ownership` (a change to Odoo) and `accountable-support` (Claude Code Projects).

The route for cheap or free models builds a smaller CRM:

- **W1D3:** four pages with an Add form only.
- **W1D4:** fewer checks.
- **W1D5:** a single reviewer subagent and a simpler Supabase step.
- **W2D2 to W2D4:** lectures only.
- **W2D5:** a pipeline board in place of the Copilot.

## Git conventions

- Use `git checkout`, never `git switch`.
- Each change gets its own branch, merged into your own `main`. The student commits, not the agent.
- `origin` is Ed's repo. The student's own fork is added as the `fork` remote on W1D3. Never push to `origin`.
- To move onto Ed's version for a day: `git branch my-dayN` first, then `git checkout --no-track -B main origin/<branch>`.
- From W2D2 onwards, run `npm run seed` after every checkout.
- **Sharing PRs:**
  - The PR branch starts from `origin/main` and holds only `community_contributions/<folder>/`.
  - At most 5 files, under 2,000 lines (the day's documents can be any length), no lines deleted, and no secrets or emojis.
  - What to share depends on the day:
    - W1D3: `intent`, `spec`, `plan`, `REVIEW` and a `README`
    - W1D4: `STANDARDS` and `IMPROVE`
    - W1D5: the two subagent files

## Community contributions

| Folder | What's there | Notable |
|---|---|---|
| `SabiMantock` | W1D3 docs | The most thorough. Requirement IDs (RUN, STAGE, DASH, A11Y and more) with a traceability table, 10 phases, WCAG AA color tokens, keyboard drag on the pipeline and axe checks in every e2e test. Mockup D combines B's dashboard with A's board. |
| `justinunderhill` | W1D3 docs | Mockup C with a Midnight rail. Deleting a contact who is the main contact on a deal is blocked (409). Uses a `clock.py` for "today". 9 phases. |
| `sarvjot23` | W1D3 docs | Requirement IDs checked by `scripts/check-trace.mjs` inside `npm test`. Alembic migrations from the start. API types generated from OpenAPI. Code organized by feature. |
| `verbodh-pte` | W1D3 docs, standards, improve, two write-ups | Short, plain sentences with IDs S01 to S86. Their write-ups cover a later Copilot and a HubSpot import (the lessons include a regex that runs in quadratic time and proving a test can fail) and a phone layout. |
| `ruifspinto` | W1D3 to W1D5 | Built on the cheap route (OpenCode with `mimo-v2.6-flash`). Includes OpenCode subagent files for a read-only reviewer and ui-check. |
| `Eigbefoh` | W1D4 standards and improve | Lessons such as "never decide from cached data", sample data that can't reach a real person, and no tests that depend on the time of day. |

Patterns that show up across several builds:

- The fonts are bundled through `@fontsource` so the app works offline.
- dnd-kit, TanStack Query and Table, Recharts and Radix are the usual libraries.
- Card positions are renumbered after each drop.
- The funnel is counted from stage history.
- White text on Cerulean or Raspberry fails WCAG AA, so darker shades are added for text.
- The e2e tests fail on any console error.

## Where your working tree stands

You're on `main` with the W1D2 setup done but not committed:

- `.claude/settings.json` has the three permission rules: allow `npm test`, ask before `git push *`, deny reading `.env`. It also enables `frontend-design@anthropic-plugin-directory`.
- `.mcp.json` adds the Playwright MCP server at project scope.
- The brand skill is in `.claude/skills/brand/SKILL.md`, `docs/BRAND.md` is deleted, and its line is gone from `AGENTS.md`.
- `CLAUDE.md` and `notes.txt` (your lecture notes for W1D1 and W1D2) are untracked.
- No `fork` remote yet. That's added at the start of W1D3.

Things to check before you commit `"Day 2 setup"`:

1. **The brand skill is set to `user-invocable-only`** in `.claude/settings.local.json` (`skillOverrides`). With that setting, Claude can't load it by itself for UI work, which is why it didn't appear among this session's skills. The course wants it used automatically for every UI task. Remove the override if you want that.
2. **`git add .` will also commit `notes.txt`, `CLAUDE.md` and this `summary.md`.** Add `notes.txt` and `summary.md` to `.gitignore`, or leave them out of the commit, if you don't want them in the repo. A `CLAUDE.md` containing `@AGENTS.md` is a setup the course supports. The course leaves it out on purpose so that every agent reads the same `AGENTS.md`.
3. **The skill's description has a small typo:** "Use for any UI works".
