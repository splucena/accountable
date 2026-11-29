import { expect, test } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { failure, mockApi, renderApp } from "../test/render";
import {
  contactRow,
  deal,
  organization,
  organizationRow,
  page,
} from "../test/fixtures";

const rows = [
  organizationRow(),
  organizationRow({ id: 4, name: "Saltmarsh Brewing Co.", website: null }),
];

function lastCall(calls: { method: string; url: string }[], method: string) {
  return calls.filter((c) => c.method === method).at(-1);
}

test("the list shows each organization, and searching asks the server", async () => {
  const calls = mockApi({
    "GET /organizations": (url: string) =>
      url.includes("q=zephyr") ? page([]) : page(rows, { total: 2 }),
  });
  renderApp("/organizations");

  const table = await screen.findByRole("table", { name: "Organizations" });
  expect(
    await within(table).findByText("Saltmarsh Brewing Co."),
  ).toBeInTheDocument();
  expect(screen.getByText("2 organizations")).toBeInTheDocument();

  await userEvent.type(
    screen.getByRole("searchbox", { name: "Search organizations" }),
    "zephyr",
  );
  expect(
    await screen.findByText("No organizations match “zephyr”"),
  ).toBeInTheDocument();
  expect(lastCall(calls, "GET")?.url).toContain("q=zephyr");

  // The empty list's own button, not the X in the search box.
  await userEvent.click(
    screen.getByText("Clear search", { selector: "button" }),
  );
  expect(await screen.findByText("Halvorsen Logistics")).toBeInTheDocument();
});

test("sorting and paging go to the server", async () => {
  const calls = mockApi({
    "GET /organizations": page(rows, { total: 60 }),
  });
  renderApp("/organizations");
  await screen.findByText("Halvorsen Logistics");

  await userEvent.click(screen.getByRole("button", { name: /Industry/ }));
  await waitFor(() =>
    expect(lastCall(calls, "GET")?.url).toContain("sort=industry"),
  );
  await userEvent.click(screen.getByRole("button", { name: /Industry/ }));
  await waitFor(() =>
    expect(lastCall(calls, "GET")?.url).toContain("order=desc"),
  );

  await userEvent.click(screen.getByRole("button", { name: /Next/ }));
  await waitFor(() => expect(lastCall(calls, "GET")?.url).toContain("page=2"));
});

test("an empty list invites the first organization", async () => {
  mockApi({ "GET /organizations": page([]) });
  renderApp("/organizations");
  expect(
    await screen.findByText("No organizations yet. Add the first one."),
  ).toBeInTheDocument();
});

test("adding an organization sends its details, with blanks as nothing", async () => {
  const calls = mockApi({
    "GET /organizations": page(rows),
    "POST /organizations": organization({ id: 9, name: "Zephyr Labs" }),
  });
  renderApp("/organizations");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add organization" }),
  );
  const dialog = await screen.findByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Zephyr Labs");
  await userEvent.type(within(dialog).getByLabelText("Industry"), "Research");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add organization" }),
  );

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(lastCall(calls, "POST")).toMatchObject({
    body: {
      name: "Zephyr Labs",
      website: null,
      industry: "Research",
      notes: null,
    },
  });
});

test("the server's messages show beside the fields they're about", async () => {
  mockApi({
    "GET /organizations": page(rows),
    "POST /organizations": failure(422, {
      detail: "Check the highlighted fields",
      errors: { name: "That name is already taken" },
    }),
  });
  renderApp("/organizations");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add organization" }),
  );
  const dialog = await screen.findByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Halvorsen");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add organization" }),
  );
  expect(
    await within(dialog).findByText("That name is already taken"),
  ).toBeInTheDocument();
});

test("a row's Edit button edits it without opening the record", async () => {
  const calls = mockApi({
    "GET /organizations": page(rows),
    "PUT /organizations/3": organization(),
  });
  renderApp("/organizations");
  await userEvent.click(
    await screen.findByRole("button", { name: "Edit Halvorsen Logistics" }),
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Edit organization",
  });
  expect(within(dialog).getByLabelText("Name")).toHaveValue(
    "Halvorsen Logistics",
  );
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() => expect(lastCall(calls, "PUT")).toBeDefined());
  expect(
    screen.getByRole("heading", { name: "Organizations" }),
  ).toBeInTheDocument();
});

test("a row's Delete button says what happens, then deletes", async () => {
  const calls = mockApi({
    "GET /organizations": page(rows),
    "GET /organizations/3/delete-impact": {
      name: "Halvorsen Logistics",
      contacts: 2,
      deals: 1,
    },
    "DELETE /organizations/3": undefined,
  });
  renderApp("/organizations");
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete Halvorsen Logistics" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  expect(
    await within(dialog).findByText(/Its 2 contacts and 1 deal will be kept/),
  ).toBeInTheDocument();
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Delete organization" }),
  );
  await waitFor(() => expect(lastCall(calls, "DELETE")).toBeDefined());
});

test("clicking a row opens its page, with its contacts and deals", async () => {
  mockApi({
    "GET /organizations": page(rows),
    "GET /organizations/3": organization({
      deals: [deal(), deal({ id: 13, name: "Old fleet deal", stage: "won" })],
    }),
  });
  renderApp("/organizations");
  await userEvent.click(await screen.findByText("halvorsen.example"));

  expect(
    await screen.findByRole("heading", { name: "Halvorsen Logistics" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "halvorsen.example" }),
  ).toHaveAttribute("href", "https://halvorsen.example");
  expect(screen.getByText("Prefers quarterly invoices")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Priya Raman" })).toHaveAttribute(
    "href",
    "/contacts/7",
  );
  expect(screen.getByText("Old fleet deal")).toBeInTheDocument();
  // Only the open deal counts toward the open pipeline.
  expect(screen.getByText("$39,500", { selector: ".v" })).toBeInTheDocument();
});

test("an organization with nothing linked says so", async () => {
  mockApi({
    "GET /organizations/3": organization({
      website: null,
      industry: null,
      notes: null,
      contacts: [],
      deals: [],
    }),
  });
  renderApp("/organizations/3");
  expect(
    await screen.findByText("No contacts at Halvorsen Logistics yet."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("No deals with Halvorsen Logistics yet."),
  ).toBeInTheDocument();
  expect(screen.getAllByText("Not set")).toHaveLength(2);
});

test("a contact added from the organization's page belongs to it", async () => {
  const calls = mockApi({
    "GET /organizations/3": organization(),
    "POST /contacts": contactRow({ id: 30, name: "Mo Reyes" }),
  });
  renderApp("/organizations/3");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add contact" }),
  );
  const dialog = await screen.findByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Mo Reyes");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add contact" }),
  );
  await waitFor(() => expect(lastCall(calls, "POST")).toBeDefined());
  expect(lastCall(calls, "POST")).toMatchObject({
    body: { name: "Mo Reyes", organization_id: 3, status: "lead" },
  });
});

test("deleting from the organization's page goes back to the list", async () => {
  mockApi({
    "GET /organizations": page(rows),
    "GET /organizations/3": organization(),
    "GET /organizations/3/delete-impact": { name: "Halvorsen Logistics" },
    "DELETE /organizations/3": undefined,
  });
  renderApp("/organizations/3");
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete organization" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  await within(dialog).findByText(/It has no contacts or deals/);
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Delete organization" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Organizations" }),
  ).toBeInTheDocument();
});

test("a record that isn't there says so", async () => {
  mockApi({});
  renderApp("/organizations/999");
  expect(
    await screen.findByRole("heading", { name: "That record isn't here" }),
  ).toBeInTheDocument();
});

test("the organization's page says who added it, and who last changed it once changed", async () => {
  mockApi({ "GET /organizations/3": organization() });
  const first = renderApp("/organizations/3");
  expect(
    await screen.findByText("Added by jane@company.com on 12 Nov 2026"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Last changed by/)).not.toBeInTheDocument();
  first.unmount();

  mockApi({
    "GET /organizations/3": organization({
      updated_at: "2026-11-20T16:05:00",
      updated_by: "sam@company.com",
    }),
  });
  renderApp("/organizations/3");
  expect(
    await screen.findByText("Last changed by sam@company.com on 20 Nov 2026"),
  ).toBeInTheDocument();
});

test("sample data shows Sample data in place of an email", async () => {
  mockApi({
    "GET /organizations/3": organization({
      created_by: null,
      updated_by: null,
    }),
  });
  renderApp("/organizations/3");
  expect(
    await screen.findByText("Added by Sample data on 12 Nov 2026"),
  ).toBeInTheDocument();
});
