# Spec: Search

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

One search box that finds any organization, contact or deal. The tables keep their own search boxes (R8), which do something different: they filter the rows of one table.

## Requirements

- **R58. The search box.** A search box sits in the top bar of every screen once signed in. Typing in it, after a short pause, shows a dropdown of matches under it. With nothing typed there's no dropdown. The dropdown scrolls if it's taller than the window.
- **R59. What matches.** An organization, a contact or a deal matches when the typed text is part of its name, anywhere in the name, in any case ("north" finds "Northwind Traders" and "NORTH" finds it too). Only names are searched, so an email, a phone number or a note doesn't match. Letters with accents count as letters: "josé" finds "JOSÉ". `%` and `_` in what's typed are ordinary characters. Spaces at either end are ignored. The results are the same on SQLite and on Postgres.
- **R60. What the dropdown shows.** Matches are grouped under Organizations, Contacts and Deals, in that order, with at most 5 in each group. A group with no matches isn't shown. Within a group, names that begin with the typed text come first, then the rest, each in alphabetical order. A contact or a deal also shows its organization's name beside it, so two records with the same name can be told apart. When nothing matches the dropdown says "No match for 'xyz'." with what was typed.
- **R61. Choosing a result.** Clicking a result, or choosing it with the keyboard, opens that record's page and closes the dropdown. From the keyboard: typing opens the dropdown, Down and Up move through the results from one group to the next, Enter opens the highlighted one, and Escape closes the dropdown and keeps the text. Tab leaves the box and closes the dropdown. The box and the dropdown are announced to screen readers as a search box with a list of results, and the highlighted result is announced as it changes.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/search?q=` | `{ organizations: [{ id, name }], contacts: [{ id, name, organization_name }], deals: [{ id, name, organization_name }] }`, up to 5 of each (R59, R60) |

## Screen

**Search box.** In the top bar between the page title and the page's main action, as wide as the room allows up to 360px, narrowing at 1024px, with a Lucide search icon inside its left edge and the placeholder "Search by name". It's a rounded field (14px) in the panel color with no outline.

**Dropdown.** A panel under the box in the panel color (white in the light theme, black in the dark), 14px corners, a soft shadow, no outline. Each group has a small heading in a muted color ("Organizations", "Contacts", "Deals") and rows 40px high: a Lucide icon (Building2, User, Handshake), the name with the matched text in semibold, and the organization's name to the right in a muted color. The highlighted row has the page background as its fill in the light theme and Midnight in the dark.
