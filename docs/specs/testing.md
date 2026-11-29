# Spec: Testing

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

How the app is tested and checked.

## Testing

- **Backend (pytest):** the business rules through the service layer and the API: stage probabilities, hand-set probabilities kept, stage-change entries, the customer rule, the funnel and its Lost category, each delete rule, board positions (including renumbering), follow-up states around today, late deals, every dashboard figure against a small known data set, validation messages, persistence across a restart, and speed with 1,000 organizations, 5,000 contacts and 2,000 deals. Each test uses a fresh temporary database.
- **Frontend (Vitest):** form checks, money and date formatting, follow-up and late labels, and the board's optimistic totals; and each screen through the app's own routes with the API mocked: the tables' search, filters, sorting and pages, every form, the record pages and timelines, the searchable select by mouse and keyboard, and moving cards on the board with the keyboard, including the rollback when a save fails.
- **End to end (Playwright with installed Google Chrome):** the tests start the backend and frontend on their own ports (8100 and 5180) with their own database (`e2e/.tmp/e2e.db`), reset before each test. They cover adding, searching, sorting, editing and deleting in each table; the contacts filter; record pages; dragging a card between and within columns and checking it after a refresh; adding a deal in a column; logging an activity with a follow-up and seeing it on the dashboard; winning a deal and seeing the contact become a customer; keyboard use and Escape; speed; and no console errors or warnings on any screen.
- **Coverage:** unit tests cover at least 80% of the frontend (statements, branches, functions and lines) and of the backend; `npm test` fails below that.
- **Checks (`npm run check`):** Prettier and ESLint (the recommended JavaScript, TypeScript, React Hooks and jsx-a11y rules) for the frontend, ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's C901), tsc and ty for types, gitleaks over every branch's history and the working folder (allowing only the git-ignored `.env` and installed dependencies, in `.gitleaks.toml`), then `npm test`. `npm run check:quick` is the same without the end-to-end tests.
- **By hand:** before a change is called done, someone uses what it touches in a real browser, the way a salesperson would, and checks each screen by eye with the console open.
