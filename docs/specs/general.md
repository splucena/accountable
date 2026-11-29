# Spec: General

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

What holds across the whole app.

## Requirements

- **R1.** One command, `npm run dev`, starts the backend and the frontend on Mac, Linux and Windows. It needs the settings in `.env` (R69). The browser opens at `http://localhost:5173`, on the sign-in screen, or on the dashboard when it already holds a session.
- **R2.** The app needs an internet connection, because the data and the accounts are in Supabase. Fonts, icons and libraries are bundled, so nothing else is fetched. The tests need no connection (R71).
- **R3.** Every change is saved in the database, Postgres on Supabase, straight away, and is still there after a refresh and a restart. In test mode the database is a SQLite file (see `architecture.md`).
- **R4.** When the database is new, whether a SQLite file that doesn't exist or a Postgres database with no tables yet, the backend creates the tables and fills them with the sample data (R68). `npm run seed` deletes everything and loads the sample data again; against Postgres it first asks the person to type `yes`, because it deletes the team's data.
- **R5.** With the sample data, every screen loads and every action responds in well under a second (target: under 300 ms for any API call on a laptop, measured on a local database; against Supabase it also depends on the connection to it).
- **R6.** Light and dark themes (R62 to R65), laid out for a laptop or desktop screen of 1280px wide or more. It still works at 1024px wide.
- **R7.** The browser's console shows no errors or warnings during normal use. The one exception is the browser's own log of a refused request, such as a wrong password or a session that has ended.
