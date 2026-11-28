import { expect, test } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { failure, mockApi, renderApp } from "../test/render";
import { dashboard } from "../test/fixtures";

test("the dashboard shows the figures, the stages and what happened lately", async () => {
  mockApi({ "GET /dashboard": dashboard() });
  renderApp("/");

  expect(await screen.findByTestId("open-pipeline")).toHaveTextContent(
    "$120,000",
  );
  expect(screen.getByText("2 late")).toBeInTheDocument();
  expect(screen.getByText("+50% vs October")).toBeInTheDocument();
  expect(screen.getByTestId("deals-won-this-month")).toHaveTextContent("3");
  const recent = screen.getByRole("region", { name: "Recent activity" });
  expect(
    within(recent).getByText("Moved from Qualified to Proposal"),
  ).toBeInTheDocument();
  expect(screen.getByText("Send revised quote")).toBeInTheDocument();
  expect(document.title).toBe("Dashboard · Accountable");
});

test("a quiet month says so", async () => {
  mockApi({
    "GET /dashboard": dashboard({
      figures: {
        ...dashboard().figures,
        open_count: 1,
        late_count: 0,
        won_last_month: 0,
      },
      recent: [],
    }),
  });
  renderApp("/");
  expect(await screen.findByText("Nothing won in October")).toBeInTheDocument();
  const summary = screen.getByRole("region", { name: "Summary" });
  expect(within(summary).getByText("1 deal")).toBeInTheDocument();
  expect(screen.getByText("Nothing has happened yet.")).toBeInTheDocument();
});

test("a dashboard that can't load says why", async () => {
  mockApi({
    "GET /dashboard": failure(500, { detail: "The database is busy" }),
  });
  renderApp("/");
  expect(await screen.findByText("The database is busy")).toBeInTheDocument();
});

test("Add deal opens the deal form", async () => {
  mockApi({ "GET /dashboard": dashboard() });
  renderApp("/");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add deal" }),
  );
  expect(
    await screen.findByRole("dialog", { name: "Add deal" }),
  ).toBeInTheDocument();
});

test("an unknown address goes to the dashboard, and the rail moves between pages", async () => {
  mockApi({
    "GET /dashboard": dashboard(),
    "GET /deals": {
      items: [],
      total: 0,
      page: 1,
      page_size: 25,
      sort: "close_date",
      order: "asc",
    },
  });
  renderApp("/no-such-page");
  expect(
    await screen.findByRole("heading", { name: "Dashboard" }),
  ).toBeInTheDocument();
  await userEvent.click(
    within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", {
      name: "Deals",
    }),
  );
  expect(await screen.findByRole("heading", { name: "Deals" })).toBeVisible();
  expect(document.title).toBe("Deals · Accountable");
});
