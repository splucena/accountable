# Spec: Deployment and settings

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

How Accountable is hosted, what it needs to start, and how it is run on a computer the way it runs in production. The data and the accounts are in Supabase; the app is hosted on Render's free plan.

## Requirements

- **R66. One web service.** The app deploys to Render's free plan as one web service. FastAPI serves the built frontend and the API from the same address, the service's `onrender.com` address, so there's no second server and no CORS setup. Any address that isn't under `/api` and isn't a built file gets the app's page, so a refresh on any screen works. A service on the free plan stops when it's idle; the first request after a pause is slow, and nothing is lost.
- **R67. render.yaml.** A `render.yaml` at the repo root describes the service: its runtime, the free plan, the build and start commands (R70), and `/` as its health check. `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are declared in it by name only, to be entered in Render. The file holds no value for any of them.
- **R68. Migrations when it starts.** Every time the backend starts, it applies any database migrations that haven't been applied yet, before it accepts a request. The same migrations build the tables on SQLite and on Postgres. If a migration fails, the backend stops with a message that says which one. A database with no tables yet gets its tables and then the sample data (R4), so Supabase starts with the sample data. A database that has its tables is never filled again.
- **R69. Settings.** The three settings are `DATABASE_URL` (the Postgres connection string from Supabase), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. In development they're in `.env`, which is git-ignored; `.env.example` lists the names with no values. In Render they're entered in its dashboard. A real environment variable wins over `.env`. If any of the three is missing, outside test mode, the backend doesn't start and says which are missing. The publishable key is the only Supabase key the frontend gets.
- **R70. Running it the way Render runs it.** `npm run build` builds the frontend. `npm start` applies the migrations and serves the built frontend and the API on `http://localhost:8000` (or the port in `PORT`), the same command Render runs. It needs the settings in `.env` and an internet connection, and signs in against Supabase.
- **R71. Tests never touch Supabase.** `npm test` and `npm run check` use their own SQLite databases and the test sign-in (R57), and ignore `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` whether or not `.env` has them. They need no internet connection and CI needs no secrets.
