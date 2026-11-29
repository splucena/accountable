# Spec: General

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

What holds across the whole app.

## Requirements

- **R1.** One command, `npm run dev`, starts the backend and the frontend on Mac, Linux and Windows. The browser opens on the dashboard at `http://localhost:5173`.
- **R2.** The app works with no internet connection. Fonts, icons and libraries are bundled.
- **R3.** Every change is saved in a SQLite database file straight away, and is still there after a refresh and a restart.
- **R4.** When the database file doesn't exist, the backend creates it and fills it with the sample data. `npm run seed` deletes everything and loads the sample data again.
- **R5.** With the sample data, every screen loads and every action responds in well under a second (target: under 300 ms for any API call on a laptop).
- **R6.** Light mode only, laid out for a laptop or desktop screen of 1280px wide or more. It still works at 1024px wide.
- **R7.** The browser's console shows no errors or warnings during normal use.
