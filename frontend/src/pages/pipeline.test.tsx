import { afterEach, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { failure, mockApi, renderApp } from "../test/render";
import { deal, dealDetail, pipeline } from "../test/fixtures";

const cards = [
  deal(),
  deal({
    id: 13,
    name: "Fleet tracking pilot",
    stage: "new",
    value: 12000,
    expected: 1200,
    probability: 10,
    is_late: true,
    organization: null,
    contact_initials: null,
  }),
  deal({ id: 14, name: "Warehouse scanners", stage: "won", value: 8000 }),
  deal({
    id: 15,
    name: "Depot software",
    stage: "lost",
    lost_from_stage: "proposal",
  }),
];

function column(stage: string) {
  return screen.getByTestId(`cards-${stage}`).closest("section") as HTMLElement;
}

test("the board shows each stage's cards and figures, and the open totals", async () => {
  mockApi({ "GET /pipeline": pipeline(cards) });
  renderApp("/pipeline");

  expect(await screen.findByText("Fleet tracking pilot")).toBeInTheDocument();
  expect(screen.getByTestId("open-value")).toHaveTextContent("$51,500");
  expect(screen.getByText(/Open pipeline · 2 deals/)).toBeInTheDocument();
  expect(within(column("new")).getByText("No organization")).toBeVisible();
  expect(
    within(column("new")).getByText("Late", { selector: ".chip" }),
  ).toBeVisible();
  expect(within(column("lost")).getByText("At Proposal")).toBeVisible();
  // Closed columns have no Add button.
  expect(screen.queryByRole("button", { name: "Add deal in Won" })).toBeNull();
});

test("a card opens its deal with a click or Enter", async () => {
  mockApi({
    "GET /pipeline": pipeline(cards),
    "GET /deals/12": dealDetail(),
    "GET /deals/13": dealDetail({ id: 13, name: "Fleet tracking pilot" }),
  });
  renderApp("/pipeline");
  await userEvent.click(await screen.findByText("Route planning licences"));
  expect(
    await screen.findByRole("heading", { name: /Route planning licences/ }),
  ).toBeInTheDocument();
});

test("Enter on a card opens its deal", async () => {
  mockApi({
    "GET /pipeline": pipeline(cards),
    "GET /deals/13": dealDetail({ id: 13, name: "Fleet tracking pilot" }),
  });
  renderApp("/pipeline");
  const card = await screen.findByRole("button", {
    name: "Fleet tracking pilot, no organization, $12,000, late",
  });
  card.focus();
  await userEvent.keyboard("{Enter}");
  expect(
    await screen.findByRole("heading", { name: /Fleet tracking pilot/ }),
  ).toBeInTheDocument();
});

test("a column's + adds a deal in that stage", async () => {
  const calls = mockApi({
    "GET /pipeline": pipeline(cards),
    "POST /deals": dealDetail({ id: 60 }),
  });
  renderApp("/pipeline");
  await userEvent.click(
    await screen.findByRole("button", { name: "Add deal in Negotiation" }),
  );
  const dialog = await screen.findByRole("dialog", { name: "Add deal" });
  expect(within(dialog).getByLabelText("Stage")).toHaveValue("negotiation");
  expect(within(dialog).getByLabelText("Probability of close")).toHaveValue(75);
  await userEvent.type(within(dialog).getByLabelText("Name"), "Cold storage");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Add deal" }),
  );
  expect(await within(dialog).findByRole("alert")).toBeVisible();
  expect(calls.some((c) => c.method === "POST")).toBe(false);
});

test("a long closed column can show all its deals, and then the latest 50 again", async () => {
  const board = pipeline(cards);
  const won = board.columns.find((c) => c.stage === "won")!;
  won.count = 80;
  won.has_more = true;
  const calls = mockApi({
    "GET /pipeline": (url: string) =>
      url.includes("all=true")
        ? {
            ...board,
            columns: board.columns.map((c) =>
              c.stage === "won" ? { ...c, has_more: false } : c,
            ),
          }
        : board,
  });
  renderApp("/pipeline");
  await userEvent.click(
    await screen.findByRole("button", { name: "Show all 80" }),
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "Show the latest 50" }),
  );
  await waitFor(() =>
    expect(calls.filter((c) => c.url.includes("all=true"))).toHaveLength(1),
  );
});

test("a board that can't load says why", async () => {
  mockApi({
    "GET /pipeline": failure(500, { detail: "The database is busy" }),
  });
  renderApp("/pipeline");
  expect(await screen.findByText("The database is busy")).toBeInTheDocument();
});

/**
 * jsdom lays nothing out, so give the board a layout: columns side by side, cards
 * stacked in each. dnd-kit's keyboard moves work from these positions.
 */
function layOutBoard() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const columns = [...document.querySelectorAll("section[data-stage]")];
      const index = columns.indexOf(this.closest("section[data-stage]")!);
      if (index < 0) {
        // The drag overlay sits over the card it lifted.
        const id = this.getAttribute("data-deal-id");
        const lifted = document.querySelector<HTMLElement>(
          `section [data-deal-id="${id}"]`,
        );
        return lifted ? lifted.getBoundingClientRect() : new DOMRect();
      }
      const left = index * 300;
      if (this.matches("[data-deal-id]")) {
        const stack = [...this.parentElement!.children];
        return new DOMRect(left, 100 + stack.indexOf(this) * 100, 280, 90);
      }
      return new DOMRect(left, 100, 280, 600);
    },
  );
}

afterEach(() => vi.restoreAllMocks());

const fleet = "Fleet tracking pilot, no organization, $12,000, late";

async function pickUp(name: string) {
  const card = await screen.findByRole("button", { name });
  card.focus();
  await userEvent.keyboard("[Space]");
  return card;
}

test("a card moved with the keyboard is saved in its new column", async () => {
  layOutBoard();
  const moved = cards.map((c) =>
    c.id === 13 ? { ...c, stage: "qualified" as const } : c,
  );
  let saved = false;
  const calls = mockApi({
    "GET /pipeline": () => pipeline(saved ? moved : cards),
    "POST /deals/13/move": () => {
      saved = true;
      return moved[1];
    },
  });
  renderApp("/pipeline");
  await pickUp(fleet);
  await userEvent.keyboard("[ArrowRight]");
  await userEvent.keyboard("[Space]");

  await waitFor(() =>
    expect(calls.find((c) => c.method === "POST")).toMatchObject({
      url: "/api/deals/13/move",
      body: { stage: "qualified", before_id: null, after_id: null },
    }),
  );
  expect(
    within(column("qualified")).getByText("Fleet tracking pilot"),
  ).toBeVisible();
});

test("a move that can't be saved puts the card back and says so", async () => {
  layOutBoard();
  mockApi({
    "GET /pipeline": pipeline(cards),
    "POST /deals/13/move": failure(500, { detail: "The database is busy" }),
  });
  renderApp("/pipeline");
  await pickUp(fleet);
  await userEvent.keyboard("[ArrowRight]");
  await userEvent.keyboard("[Space]");

  expect(
    await screen.findByText(
      "Fleet tracking pilot couldn't be moved, so it's back where it was. The database is busy",
    ),
  ).toBeInTheDocument();
  expect(within(column("new")).getByText("Fleet tracking pilot")).toBeVisible();
});

test("a card can be moved down its column", async () => {
  layOutBoard();
  const twoNew = [
    ...cards,
    deal({ id: 16, name: "Cold storage", stage: "new", position: 2000 }),
  ];
  const calls = mockApi({
    "GET /pipeline": pipeline(twoNew),
    "POST /deals/13/move": deal({ id: 13, stage: "new" }),
  });
  renderApp("/pipeline");
  await pickUp(fleet);
  await userEvent.keyboard("[ArrowDown]");
  await userEvent.keyboard("[Space]");

  await waitFor(() =>
    expect(calls.find((c) => c.method === "POST")).toMatchObject({
      body: { stage: "new", before_id: 16, after_id: null },
    }),
  );
});

test("Escape puts a picked-up card back without saving", async () => {
  layOutBoard();
  const calls = mockApi({ "GET /pipeline": pipeline(cards) });
  renderApp("/pipeline");
  await pickUp(fleet);
  await userEvent.keyboard("[ArrowRight]");
  await userEvent.keyboard("[Escape]");

  await waitFor(() =>
    expect(
      within(column("new")).getByText("Fleet tracking pilot"),
    ).toBeVisible(),
  );
  expect(calls.some((c) => c.method === "POST")).toBe(false);
});
