# Spec: Tables

Part of the Accountable spec. The summary and index are in `docs/spec.md`.

The Organizations, Contacts and Deals tables.

## Requirements

These apply to the Organizations, Contacts and Deals tables.

- **R8.** A search box filters the rows as you type (after a short pause). Organizations search by name, website and industry; contacts by name, email, phone, job title and organization name; deals by name, organization name and main contact's name.
- **R9.** Clicking a column heading sorts by that column; clicking again reverses the order. The heading shows the current direction.
- **R10.** Tables show 25 rows a page, with next and previous buttons, the page number and the total number of records. Searching, sorting and paging are done by the backend so they stay fast with thousands of rows.
- **R11.** Each table has an "Add" button that opens a form in a dialog. Each row has Edit and Delete. Clicking the row elsewhere opens the record's page. This is how a new deal, lead or customer is added.
- **R12.** Delete asks first in a dialog that says what happens to the linked records, with their counts. For example: "Delete Northwind Traders? Its 4 contacts and 3 deals will be kept, with no organization."

## Screen

**Organizations, Contacts, Deals tables.** A panel holding a toolbar (search box, the Contacts status filter as a segmented control, the Add button in Sea Green) above the table. Rows are 44px high, numbers and dates right-aligned in JetBrains Mono, status and stage as colored chips. Pagination sits below the table. Empty results say "No contacts match 'smith'" with a button to clear the search.
