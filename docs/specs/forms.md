# Spec: Forms

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

Record forms, their checks and the searchable selects.

## Requirements

- **R23.** Forms check input before saving and show a message beside each field that's wrong: a missing required field, a badly formed email, a negative value, a probability outside 0 to 100, a website that isn't a web address. Nothing is saved until every field is right. The backend checks the same rules and returns the same messages, so a bad request can never save bad data.
- **R24.** Forms work from the keyboard: Tab moves between fields, Enter submits, Escape closes the dialog without saving. The first field has focus when a dialog opens, and focus returns to the button that opened it when it closes.
- **R25.** Organization and contact fields that pick another record use a searchable select, so they stay usable with thousands of records. Stage, status and activity type use the browser's native select.

## Dialogs

**Dialogs.** Centered, rounded, white, with a dimmed backdrop. Forms are one column, labels above fields, error messages in Raspberry Deep below each field. The save button is Sea Green with Midnight text; delete confirmation uses a Raspberry Deep button with white text.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/lookup/{organizations,contacts}?q=` | Short lists for the searchable selects |
