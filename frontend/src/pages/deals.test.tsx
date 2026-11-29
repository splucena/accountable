import { expect, test } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { failure, mockApi, renderApp } from "../test/render";
import { activity, contact, deal, dealDetail, page } from "../test/fixtures";

type Calls = ReturnType<typeof mockApi>;
const lastCall = (calls: Calls, method: string) =>
  calls.filter((c) => c.method === method).at(-1);

const rows = [
  deal(),
  deal({
    id: 13,
    name: "Fleet tracking pilot",
    organization: null,
    contact: null,
    contact_initials: null,
    stage: "negotiation",
    is_late: true,
  }),
];

const contacts = [
  { id: 7, name: "Priya Raman", detail: "Halvorsen Logistics" },
  { id: 8, name: "Mo Reyes", detail: "Halvorsen Logistics" },
];

/** Contacts whose name contains what was typed, as the lookup does. */
function lookup(url: string) {
  const q = new URL(url, "http://x").searchParams.get("q") ?? "";
  return contacts.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
}

test("the stage and Late filters go to the server, and can be cleared", async () => {
  const calls = mockApi({
    "GET /deals": (url: string) =>
      url.includes("late=true") ? page([]) : page(rows),
  });
  renderApp("/deals");
  expect(await screen.findByText("Fleet tracking pilot")).toBeInTheDocument();

  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Stage" }),
    "negotiation",
  );
  await waitFor(() =>
    expect(lastCall(calls, "GET")?.url).toContain("stage=negotiation"),
  );
  await userEvent.click(screen.getByRole("checkbox", { name: "Late only" }));
  expect(
    await screen.findByText("No deals match these filters"),
  ).toBeInTheDocument();

  await userEvent.click(
    screen.getByText("Clear search", { selector: "button" }),
  );
  expect(await screen.findByText("Fleet tracking pilot")).toBeInTheDocument();
  expect(lastCall(calls, "GET")?.url).not.toMatch(/stage=|late=/);
});

test("an empty list invites the first deal", async () => {
  mockApi({ "GET /deals": page([]) });
  renderApp("/deals");
  expect(
    await screen.findByText("No deals yet. Add the first one."),
  ).toBeInTheDocument();
});

test("a row's links open the organization and contact", async () => {
  mockApi({
    "GET /deals": page(rows),
    "GET /contacts/7": contact({
      email: null,
      phone: null,
      job_title: null,
      status: "lead",
      organization: null,
      deals: [],
      timeline: [],
    }),
  });
  renderApp("/deals");
  const table = await screen.findByRole("table", { name: "Deals" });
  expect(await within(table).findByText("No organization")).toBeInTheDocument();
  await userEvent.click(
    within(table).getByRole("link", { name: "Priya Raman" }),
  );
  expect(
    await screen.findByRole("heading", { name: /Priya Raman/ }),
  ).toBeInTheDocument();
});

test("a row's Delete button removes the deal", async () => {
  const calls = mockApi({
    "GET /deals": page(rows),
    "GET /deals/12/delete-impact": {
      name: "Route planning licences",
      activities_deleted: 1,
      activities_kept: 1,
    },
    "DELETE /deals/12": undefined,
  });
  renderApp("/deals");
  await userEvent.click(
    await screen.findByRole("button", {
      name: "Delete Route planning licences",
    }),
  );
  const dialog = await screen.findByRole("alertdialog");
  expect(
    await within(dialog).findByText(
      /Its 1 activity will be deleted\. 1 activity also linked to a contact/,
    ),
  ).toBeInTheDocument();
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Delete deal" }),
  );
  await waitFor(() => expect(lastCall(calls, "DELETE")).toBeDefined());
});

test("editing a deal from the list saves its new stage and probability", async () => {
  const calls = mockApi({
    "GET /deals": page(rows),
    "PUT /deals/12": dealDetail(),
  });
  renderApp("/deals");
  await userEvent.click(
    await screen.findByRole("button", { name: "Edit Route planning licences" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "won");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() => expect(lastCall(calls, "PUT")).toBeDefined());
  expect(lastCall(calls, "PUT")?.body).toMatchObject({
    stage: "won",
    probability: 100,
  });
});

test("a deal's page shows its figures, links and timeline", async () => {
  mockApi({ "GET /deals/12": dealDetail({ is_late: true }) });
  renderApp("/deals/12");
  expect(
    await screen.findByRole("heading", { name: /Route planning licences/ }),
  ).toBeInTheDocument();
  expect(screen.getByText("$39,500")).toBeInTheDocument();
  expect(screen.getByText("50%")).toBeInTheDocument();
  expect(screen.getByText("Expected close")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Halvorsen Logistics" }),
  ).toHaveAttribute("href", "/organizations/3");
  const timeline = screen.getByRole("list", { name: "Timeline" });
  // On the deal's own page, each entry links to its contact instead.
  expect(
    within(timeline).getByRole("link", { name: "Priya Raman" }),
  ).toBeVisible();
});

test("a lost deal says where it was lost, and a deal with no organization offers to choose one", async () => {
  mockApi({
    "GET /deals/12": dealDetail({
      stage: "lost",
      lost_from_stage: "negotiation",
      organization: null,
      contact: null,
      timeline: [],
    }),
    "GET /lookup/organizations": [],
  });
  renderApp("/deals/12");
  expect(await screen.findByText("Lost on")).toBeInTheDocument();
  expect(screen.getByText("Lost at")).toBeInTheDocument();
  expect(screen.getByText("No main contact.")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "choose another" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(
    within(dialog).getByText("No organization: choose one"),
  ).toBeInTheDocument();
});

test("Enter while the search is still catching up picks the first match for what was typed", async () => {
  const calls = mockApi({
    "GET /deals/12": dealDetail(),
    "GET /lookup/contacts": lookup,
    "POST /activities": activity(),
  });
  renderApp("/deals/12");
  await userEvent.click(
    await screen.findByRole("button", { name: "Log activity" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });
  await userEvent.click(
    within(dialog).getByRole("combobox", { name: /Contact/ }),
  );
  await userEvent.type(
    await screen.findByRole("textbox", { name: "Search contacts" }),
    "mo{Enter}",
  );
  await waitFor(() =>
    expect(
      within(dialog).getByRole("combobox", { name: /Contact/ }),
    ).toHaveTextContent("Mo Reyes"),
  );

  await userEvent.type(
    within(dialog).getByLabelText("What happened"),
    "Intro call",
  );
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Log activity" }),
  );
  await waitFor(() => expect(lastCall(calls, "POST")).toBeDefined());
  expect(lastCall(calls, "POST")?.body).toMatchObject({
    contact_id: 8,
    deal_id: 12,
  });
});

test("the arrow keys move through the options, and Enter picks one", async () => {
  mockApi({
    "GET /deals/12": dealDetail(),
    "GET /lookup/contacts": lookup,
  });
  renderApp("/deals/12");
  await userEvent.click(
    await screen.findByRole("button", { name: "Log activity" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });
  const picker = within(dialog).getByRole("combobox", { name: /Contact/ });
  await userEvent.click(picker);
  const search = await screen.findByRole("textbox", {
    name: "Search contacts",
  });
  await screen.findByRole("option", { name: /Mo Reyes/ });

  // "No contact" comes first, then the contacts.
  await userEvent.type(search, "{ArrowDown}{ArrowDown}{ArrowUp}");
  expect(screen.getByRole("option", { name: /Priya Raman/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await userEvent.type(search, "{Enter}");
  await waitFor(() => expect(picker).toHaveTextContent("Priya Raman"));

  await userEvent.click(picker);
  await userEvent.click(
    await screen.findByRole("option", { name: "No contact" }),
  );
  await waitFor(() => expect(picker).toHaveTextContent("No contact"));
});

test("a search with no matches says so", async () => {
  mockApi({
    "GET /deals/12": dealDetail(),
    "GET /lookup/contacts": lookup,
  });
  renderApp("/deals/12");
  await userEvent.click(
    await screen.findByRole("button", { name: "Log activity" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });
  await userEvent.click(
    within(dialog).getByRole("combobox", { name: /Contact/ }),
  );
  await userEvent.type(
    await screen.findByRole("textbox", { name: "Search contacts" }),
    "zzz",
  );
  expect(await screen.findByText("No matches for “zzz”")).toBeInTheDocument();
});

test("a deal that can't be saved shows the server's message", async () => {
  mockApi({
    "GET /deals/12": dealDetail(),
    "PUT /deals/12": failure(500, { detail: "The database is busy" }),
  });
  renderApp("/deals/12");
  await userEvent.click(
    await screen.findByRole("button", { name: "Edit deal" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Save changes" }),
  );
  expect(
    await within(dialog).findByText("The database is busy"),
  ).toBeInTheDocument();
});

test("deleting a deal goes back to the list", async () => {
  mockApi({
    "GET /deals": page(rows),
    "GET /deals/12": dealDetail(),
    "GET /deals/12/delete-impact": { name: "Route planning licences" },
    "DELETE /deals/12": undefined,
  });
  renderApp("/deals/12");
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete deal" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  expect(
    await within(dialog).findByText(/Nothing else is linked to it/),
  ).toBeInTheDocument();
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Delete deal" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Deals" }),
  ).toBeInTheDocument();
});

test("the deal's page says who added it and who last changed it", async () => {
  mockApi({
    "GET /deals/12": dealDetail({
      updated_at: "2026-11-21T08:00:00",
      updated_by: "sam@company.com",
    }),
  });
  renderApp("/deals/12");
  expect(
    await screen.findByText("Added by jane@company.com on 12 Nov 2026"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Last changed by sam@company.com on 21 Nov 2026"),
  ).toBeInTheDocument();
});
