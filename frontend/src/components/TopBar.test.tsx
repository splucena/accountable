import { expect, test } from "vitest";
import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { PageHeader } from "./PageHeader";
import { TopBarLayout } from "./TopBar";
import { mockApi, renderWithProviders } from "../test/render";

function Page() {
  return (
    <>
      <PageHeader
        title="Deals"
        subtitle="Every potential sale"
        actions={<button type="button">Add deal</button>}
      />
      <p>The page itself</p>
    </>
  );
}

test("a page's title and main action appear in the bar, and its subtitle stays in the page", () => {
  mockApi({});
  renderWithProviders(
    <Routes>
      <Route element={<TopBarLayout>{<Page />}</TopBarLayout>} path="*" />
    </Routes>,
  );
  const bar = screen.getByRole("banner");
  expect(
    within(bar).getByRole("heading", { name: "Deals", level: 1 }),
  ).toBeInTheDocument();
  expect(
    within(bar).getByRole("button", { name: "Add deal" }),
  ).toBeInTheDocument();
  expect(
    within(bar).getByRole("combobox", { name: "Search by name" }),
  ).toBeInTheDocument();
  expect(
    within(bar).queryByText("Every potential sale"),
  ).not.toBeInTheDocument();
  expect(screen.getByText("Every potential sale")).toBeInTheDocument();
});

test("a page rendered without a bar shows its title and action in place", () => {
  mockApi({});
  renderWithProviders(<Page />);
  expect(
    screen.getByRole("heading", { name: "Deals", level: 1 }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add deal" })).toBeInTheDocument();
  expect(screen.getByText("Every potential sale")).toBeInTheDocument();
  expect(screen.queryByRole("banner")).not.toBeInTheDocument();
});

test("a record page's bar has the search and no title or action", async () => {
  mockApi({});
  renderWithProviders(
    <Routes>
      <Route
        element={<TopBarLayout>{<p>A record</p>}</TopBarLayout>}
        path="*"
      />
    </Routes>,
  );
  const bar = screen.getByRole("banner");
  expect(
    within(bar).getByRole("combobox", { name: "Search by name" }),
  ).toBeInTheDocument();
  expect(within(bar).queryByRole("heading")).not.toBeInTheDocument();
  // The menu button is there; a page's own action is not.
  expect(
    await within(bar).findByRole("button", { name: "Account menu" }),
  ).toBeInTheDocument();
  expect(within(bar).getAllByRole("button")).toHaveLength(1);
});
