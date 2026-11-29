import { expect, test } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { GlobalSearch } from "./GlobalSearch";
import { mockApi, renderWithProviders } from "../test/render";
import type { SearchResults } from "../lib/types";

const results: SearchResults = {
  organizations: [{ id: 3, name: "Northwind Traders" }],
  contacts: [
    { id: 7, name: "Anna North", organization_name: "Northwind Traders" },
    { id: 8, name: "Ben Northrop", organization_name: null },
  ],
  deals: [
    {
      id: 12,
      name: "North Sea survey",
      organization_name: "Northwind Traders",
    },
  ],
};

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function setup(
  answer: (q: string) => SearchResults | Promise<SearchResults> = () => results,
) {
  const calls = mockApi({
    "GET /search": (url: string) =>
      answer(new URL(url, "http://x").searchParams.get("q") ?? ""),
  });
  renderWithProviders(
    <>
      <GlobalSearch delay={10} />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </>,
  );
  return calls;
}

const box = () => screen.getByRole("combobox", { name: "Search by name" });
const rowNames = () =>
  screen.getAllByRole("option").map((row) => row.textContent);

test("there is no dropdown until something is typed, and no request", async () => {
  const calls = setup();
  expect(box()).toHaveAttribute("placeholder", "Search by name");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  await userEvent.click(box());
  expect(calls).toHaveLength(0);
});

test("after a short pause it makes one request and shows the groups in order", async () => {
  const calls = setup();
  await userEvent.type(box(), "north");
  expect(
    await screen.findByRole("listbox", { name: "Search results" }),
  ).toBeInTheDocument();
  expect(calls.filter((c) => c.url.startsWith("/api/search"))).toHaveLength(1);
  expect(calls[0].url).toBe("/api/search?q=north");

  const groups = screen.getAllByRole("group");
  expect(
    groups.map(
      (g) =>
        within(g).getByText(/^(Organizations|Contacts|Deals)$/).textContent,
    ),
  ).toEqual(["Organizations", "Contacts", "Deals"]);
  // The organization's name sits beside a contact or a deal, not beside an organization.
  expect(rowNames()).toEqual([
    "Northwind Traders",
    "Anna NorthNorthwind Traders",
    "Ben Northrop",
    "North Sea surveyNorthwind Traders",
  ]);
  expect(
    within(screen.getAllByRole("option")[1]).getByText("North", {
      selector: "strong",
    }),
  ).toBeInTheDocument();
});

test("a group with no matches isn't shown, and nothing matching says so with what was typed", async () => {
  setup((q) =>
    q === "xyz"
      ? { organizations: [], contacts: [], deals: [] }
      : {
          organizations: [],
          contacts: [],
          deals: [{ id: 1, name: "Only a deal", organization_name: null }],
        },
  );
  await userEvent.type(box(), "only");
  await screen.findByRole("option");
  expect(screen.getAllByRole("group")).toHaveLength(1);
  expect(screen.queryByText("Organizations")).not.toBeInTheDocument();

  await userEvent.clear(box());
  await userEvent.type(box(), "xyz");
  expect(await screen.findByText("No match for ‘xyz’.")).toBeInTheDocument();
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
});

test("Down and Up move across the groups, and Enter opens the highlighted result", async () => {
  setup();
  await userEvent.type(box(), "north");
  await screen.findByRole("listbox");
  expect(box()).toHaveAttribute("aria-expanded", "true");

  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getAllByRole("option")[0]).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(box()).toHaveAttribute(
    "aria-activedescendant",
    screen.getAllByRole("option")[0].id,
  );
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
  expect(screen.getAllByRole("option")[3]).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getAllByRole("option")[3]).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await userEvent.keyboard("{ArrowUp}");
  expect(screen.getAllByRole("option")[2]).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await userEvent.keyboard("{Enter}");
  expect(screen.getByTestId("where")).toHaveTextContent("/contacts/8");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("Enter with nothing highlighted does nothing", async () => {
  setup();
  await userEvent.type(box(), "north");
  await screen.findByRole("listbox");
  await userEvent.keyboard("{Enter}");
  expect(screen.getByTestId("where")).toHaveTextContent("/");
  expect(screen.getByRole("listbox")).toBeInTheDocument();
});

test("Escape closes the dropdown and keeps the text; Down opens it again", async () => {
  setup();
  await userEvent.type(box(), "north");
  await screen.findByRole("listbox");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("north");
  await userEvent.keyboard("{ArrowDown}");
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
});

test("Tab leaves the box and closes the dropdown", async () => {
  setup();
  await userEvent.type(box(), "north");
  await screen.findByRole("listbox");
  await userEvent.tab();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("clicking a result opens the record and closes the dropdown", async () => {
  setup();
  await userEvent.type(box(), "north");
  await userEvent.click(
    await screen.findByRole("option", { name: /North Sea survey/ }),
  );
  expect(screen.getByTestId("where")).toHaveTextContent("/deals/12");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("clicking away closes the dropdown", async () => {
  setup();
  await userEvent.type(box(), "north");
  await screen.findByRole("listbox");
  await userEvent.click(screen.getByTestId("where"));
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("a slow answer to earlier text doesn't replace the answer to what's there now", async () => {
  let release: (value: SearchResults) => void = () => {};
  setup((q) =>
    q === "no"
      ? new Promise<SearchResults>((resolve) => {
          release = resolve;
        })
      : {
          organizations: [{ id: 1, name: "Northwind" }],
          contacts: [],
          deals: [],
        },
  );
  await userEvent.type(box(), "no");
  await waitFor(() => expect(release).not.toBe(undefined));
  await userEvent.type(box(), "rth");
  expect(
    await screen.findByRole("option", { name: "Northwind" }),
  ).toBeInTheDocument();

  release({
    organizations: [{ id: 9, name: "Stale answer" }],
    contacts: [],
    deals: [],
  });
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(screen.queryByText("Stale answer")).not.toBeInTheDocument();
  expect(screen.getByRole("option", { name: "Northwind" })).toBeInTheDocument();
});

test("the box and the results carry the roles screen readers need", async () => {
  setup();
  expect(screen.getByRole("search")).toBeInTheDocument();
  expect(box()).toHaveAttribute("aria-autocomplete", "list");
  expect(box()).toHaveAttribute("aria-expanded", "false");
  await userEvent.type(box(), "north");
  const list = await screen.findByRole("listbox", { name: "Search results" });
  expect(box()).toHaveAttribute("aria-controls", list.id);
  expect(
    screen
      .getAllByRole("group")
      .every((g) => g.hasAttribute("aria-labelledby")),
  ).toBe(true);
});
