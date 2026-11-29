import { expect, test } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { failure, mockApi, renderApp } from "../test/render";
import {
  activity,
  contact,
  contactRow,
  deal,
  organization,
  page,
} from "../test/fixtures";

type Calls = ReturnType<typeof mockApi>;
const lastCall = (calls: Calls, method: string) =>
  calls.filter((c) => c.method === method).at(-1);

const rows = [
  contactRow(),
  contactRow({
    id: 8,
    name: "Iris Moon",
    organization: null,
    email: null,
    status: "lead",
  }),
];

test("the status filter narrows the list, and its empty state names it", async () => {
  const calls = mockApi({
    "GET /contacts": (url: string) =>
      url.includes("status=customer") ? page([]) : page(rows),
  });
  renderApp("/contacts");
  expect(await screen.findByText("Iris Moon")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("radio", { name: "Customer" }));
  expect(await screen.findByText("No customer contacts")).toBeInTheDocument();
  expect(lastCall(calls, "GET")?.url).toContain("status=customer");

  await userEvent.click(
    screen.getByText("Clear search", { selector: "button" }),
  );
  expect(await screen.findByText("Iris Moon")).toBeInTheDocument();
});

test("a contact's organization link opens the organization, not the contact", async () => {
  mockApi({
    "GET /contacts": page(rows),
    "GET /organizations/3": organization({ contacts: [], deals: [] }),
  });
  renderApp("/contacts");
  await userEvent.click(
    await screen.findByRole("link", { name: "Halvorsen Logistics" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Halvorsen Logistics" }),
  ).toBeInTheDocument();
});

test("adding a contact can link an organization found by searching", async () => {
  const calls = mockApi({
    "GET /contacts": page(rows),
    "GET /lookup/organizations": [
      { id: 3, name: "Halvorsen Logistics", detail: "Logistics" },
    ],
    "POST /contacts": contactRow({ id: 30, name: "Mo Reyes" }),
  });
  renderApp("/contacts");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add contact" }),
  );
  const dialog = await screen.findByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Mo Reyes");
  await userEvent.type(within(dialog).getByLabelText("Email"), "mo@x.example");
  await userEvent.click(
    within(dialog).getByRole("combobox", { name: /Organization/ }),
  );
  await userEvent.click(
    await screen.findByRole("option", { name: /Halvorsen Logistics/ }),
  );
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add contact" }),
  );

  await waitFor(() => expect(lastCall(calls, "POST")).toBeDefined());
  expect(lastCall(calls, "POST")?.body).toEqual({
    name: "Mo Reyes",
    email: "mo@x.example",
    phone: null,
    job_title: null,
    organization_id: 3,
    status: "lead",
  });
});

test("a contact's page shows its details, deals and timeline", async () => {
  mockApi({
    "GET /contacts/7": contact({
      deals: [deal({ is_late: true }), deal({ id: 14, organization: null })],
      timeline: [
        activity(),
        activity({
          id: 41,
          type: "system",
          description: "Status changed from Lead to Qualified",
          deal: null,
          editable: false,
        }),
      ],
    }),
  });
  renderApp("/contacts/7");

  expect(
    await screen.findByRole("heading", { name: /Priya Raman/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "priya@halvorsen.example" }),
  ).toHaveAttribute("href", "mailto:priya@halvorsen.example");
  expect(screen.getByText("Late")).toBeInTheDocument();
  expect(screen.getByText(/No organization ·/)).toBeInTheDocument();
  const timeline = screen.getByRole("list", { name: "Timeline" });
  expect(
    within(timeline).getByText("Status changed from Lead to Qualified"),
  ).toBeInTheDocument();
  // Entries the app wrote can't be edited.
  expect(
    within(timeline).queryByRole("button", {
      name: 'Edit "Status changed from Lead to Qualified"',
    }),
  ).toBeNull();
});

test("a contact with nothing linked says so", async () => {
  mockApi({
    "GET /contacts/7": contact({
      organization: null,
      email: null,
      phone: null,
      job_title: null,
      deals: [],
      timeline: [],
    }),
  });
  renderApp("/contacts/7");
  expect(
    await screen.findByText("Priya Raman isn't linked to an organization."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Priya Raman isn't the main contact on any deals."),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Nothing logged yet. Log a call, email or note."),
  ).toBeInTheDocument();
});

test("a follow-up can be marked done and reopened from the timeline", async () => {
  const calls = mockApi({
    "GET /contacts/7": contact({
      timeline: [
        activity({
          follow_up_date: "2026-11-25",
          follow_up_state: "overdue",
        }),
        activity({
          id: 43,
          description: "Sent the case study",
          follow_up_date: "2026-11-20",
          follow_up_done: true,
          follow_up_state: "done",
        }),
      ],
    }),
    "POST /activities/40/done": activity(),
    "POST /activities/43/done": failure(500),
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", { name: "Mark done" }),
  );
  await waitFor(() =>
    expect(lastCall(calls, "POST")).toMatchObject({
      url: "/api/activities/40/done",
      body: { done: true },
    }),
  );

  expect(screen.getByText("Follow-up done")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Reopen" }));
  expect(
    await screen.findByText(
      "Something went wrong and nothing was saved. Try again.",
    ),
  ).toBeInTheDocument();
});

test("an activity can be edited from the timeline", async () => {
  const calls = mockApi({
    "GET /contacts/7": contact(),
    "PUT /activities/40": activity(),
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", {
      name: 'Edit "Talked through pricing"',
    }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
  const description = within(dialog).getByLabelText("What happened");
  await userEvent.clear(description);
  await userEvent.type(description, "Agreed the pricing{Enter}");

  await waitFor(() => expect(lastCall(calls, "PUT")).toBeDefined());
  expect(lastCall(calls, "PUT")?.body).toMatchObject({
    type: "call",
    description: "Agreed the pricing",
    contact_id: 7,
    deal_id: 12,
    follow_up_date: null,
    follow_up_done: false,
  });
});

test("an activity can be deleted from the timeline", async () => {
  const calls = mockApi({
    "GET /contacts/7": contact(),
    "DELETE /activities/40": undefined,
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", {
      name: 'Delete "Talked through pricing"',
    }),
  );
  const dialog = await screen.findByRole("alertdialog");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Delete activity" }),
  );
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(lastCall(calls, "DELETE")?.url).toBe("/api/activities/40");
});

test("logging an activity on a contact's page links it to the contact", async () => {
  const calls = mockApi({
    "GET /contacts/7": contact(),
    "POST /activities": activity(),
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", { name: "Log activity" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });
  await userEvent.selectOptions(within(dialog).getByLabelText("Type"), "email");
  await userEvent.type(
    within(dialog).getByLabelText("What happened"),
    "Sent the proposal",
  );
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Log activity" }),
  );

  await waitFor(() => expect(lastCall(calls, "POST")).toBeDefined());
  expect(lastCall(calls, "POST")?.body).toMatchObject({
    type: "email",
    description: "Sent the proposal",
    contact_id: 7,
    deal_id: null,
  });
});

test("a contact error with no field to show it shows at the top", async () => {
  mockApi({
    "GET /contacts/7": contact(),
    "POST /activities": failure(422, {
      detail: "Check the highlighted fields",
      errors: { contact_id: "That contact was deleted" },
    }),
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", { name: "Log activity" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Log activity" });
  await userEvent.type(
    within(dialog).getByLabelText("What happened"),
    "Sent the proposal",
  );
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Log activity" }),
  );
  expect(
    await within(dialog).findByText("That contact was deleted"),
  ).toBeInTheDocument();
});

test("a deal added from a contact's page has them as its main contact", async () => {
  const calls = mockApi({
    "GET /contacts/7": contact(),
    "POST /deals": deal({ id: 50 }),
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add deal" }),
  );
  const dialog = await screen.findByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Spare parts");
  await userEvent.type(within(dialog).getByLabelText("Value"), "1200");
  // Typing into a date input in jsdom drops the half-typed value, so set it whole.
  fireEvent.change(within(dialog).getByLabelText("Close date"), {
    target: { value: "2026-12-20" },
  });
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add deal" }),
  );

  await waitFor(() => expect(lastCall(calls, "POST")).toBeDefined());
  expect(lastCall(calls, "POST")?.body).toMatchObject({
    name: "Spare parts",
    organization_id: 3,
    contact_id: 7,
    stage: "new",
    value: 1200,
    close_date: "2026-12-20",
  });
});

test("deleting a contact goes back to the list", async () => {
  mockApi({
    "GET /contacts": page(rows),
    "GET /contacts/7": contact(),
    "GET /contacts/7/delete-impact": {
      name: "Priya Raman",
      deals: 2,
      activities_deleted: 1,
      activities_kept: 3,
    },
    "DELETE /contacts/7": undefined,
  });
  renderApp("/contacts/7");
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete contact" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  expect(
    await within(dialog).findByText(/The 2 deals it's the main contact on/),
  ).toBeInTheDocument();
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Delete contact" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Contacts" }),
  ).toBeInTheDocument();
});

test("the contact's page and each timeline entry say who added them", async () => {
  mockApi({
    "GET /contacts/7": contact({
      timeline: [
        activity({ description: "Talked through pricing" }),
        activity({
          id: 41,
          type: "system",
          description: "Status changed from Lead to Customer",
          editable: false,
          created_by: "sam@company.com",
          updated_by: "sam@company.com",
        }),
      ],
    }),
  });
  renderApp("/contacts/7");
  expect(
    await screen.findByText("Added by jane@company.com on 12 Nov 2026"),
  ).toBeInTheDocument();
  expect(screen.getByText("by jane@company.com")).toBeInTheDocument();
  expect(screen.getByText("by sam@company.com")).toBeInTheDocument();
});
