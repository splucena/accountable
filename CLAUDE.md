# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this repo is

The course repo for Ed Donner's "AI SDLC" course. Accountable, a sales CRM that grows into a Business OS with ERP, is built in it over the course. On `main` there is no application code yet, only the documents that drive the build:

- `docs/intent.md` is the MVP intent. Each later piece of work starts from its own intent in `docs/`, and the build produces `docs/spec.md`, `docs/plan.md` and `docs/REVIEW.md` alongside it.
- `docs/STATUS.md` records progress and, once there is code, how to run the app. Update it when a piece of work is finished.
- `course/` holds guides for the student and for agents. `course/for_agents/` explains what each day covers, how the git workflow goes and what to watch out for. Read it when the student asks about the course.
- `community_contributions/` holds students' shared work, added by pull request. Never edit other students' folders.
- `README.md` is the course's own guide. Leave it as it is.

## Planned stack and commands

None of this exists until the Week 1 Day 3 build creates it. The full stack is in `docs/TECH_STACK.md`:

- `frontend/`: React, Vite and TypeScript on Node 24 or later, as an npm workspace of the root `package.json`
- `backend/`: Python 3.12 FastAPI managed by uv, with `pyproject.toml` and `uv.lock` at the repo root. It uses Postgres on Supabase (SQLite in test mode) through SQLAlchemy Core with no raw SQL, and the frontend talks to it over a JSON API. Settings: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` in `.env`; `ACCOUNTABLE_TEST=1` is test mode.
- `e2e/`: Playwright Test using the installed Google Chrome. The tests start the app themselves and use their own database.

Every command is an npm script at the root, so it behaves the same on Windows, Mac and Linux:

- `npm run dev` starts the backend and the frontend together, against Supabase (needs `.env` and the internet)
- `npm run dev:test` starts them in test mode, with no Supabase: sign in with any email and `test-password`
- `npm run build` and `npm start` run the built app the way Render does
- `npm test` runs Vitest, pytest and Playwright, and fails if any test fails
- `npm run seed` resets the database to the sample data
- From Week 1 Day 4, `npm run check` runs the full harness

After pulling changes or switching branches, run `npm install` and `uv sync`.

## Git conventions in this course

- Use `git checkout`, never `git switch`.
- The student makes the commits at the end of each stage, so don't commit unless asked. Each change gets its own branch (for example `mvp`) that is merged into `main`.
- `origin` is Ed's repo (`ed-donner/accountable`) and the student's fork is the `fork` remote. Ed's finished builds are the `weekNdayN-end` branches. Don't push to `origin`.
- A sharing pull request comes from a branch made from `origin/main`. It contains only `community_contributions/<folder>/`, with no more than 5 files and no lines deleted. `course/for_agents/AGENT_GIT_GUIDE.md` has the details.
