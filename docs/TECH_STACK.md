This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, through `DATABASE_URL`, using SQLAlchemy Core with no raw SQL. Alembic migrations, run when the backend starts, build the tables on Postgres and on SQLite, and a database with no tables gets the sample data. People sign in with Supabase Auth (email and password); the browser holds only the publishable key, and the backend checks each request's token against the project's public signing keys.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

It deploys to Render's free plan as one web service (`render.yaml`): FastAPI serves the built frontend and the API from the same address. The three settings (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) are in `.env` for development and in Render's dashboard in production.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, against Supabase
- `npm run dev:test` starts them in test mode, with a SQLite file of their own and the test sign-in
- `npm run build` builds the frontend, and `npm start` runs the built app the way Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data (asking first when it's Supabase)

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests run in test mode: their own SQLite databases and a test sign-in. They never reach Supabase or the internet, whatever `.env` holds, so CI needs no secrets.
