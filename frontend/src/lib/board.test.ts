import { describe, expect, test } from "vitest";
import { moveCard, openShares, placementAt, undoMove } from "./board";
import { rebaseLists } from "../features/pipeline/Board";
import type { Deal, Pipeline, PipelineColumn, Stage } from "./types";
import { authored } from "../test/fixtures";

function card(
  id: number,
  stage: Stage,
  value: number,
  probability: number,
  extra: Partial<Deal> = {},
): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization: { id: 1, name: "Halvorsen Logistics" },
    contact: null,
    contact_initials: null,
    stage,
    value,
    probability,
    expected: (value * probability) / 100,
    close_date: "2026-12-01",
    is_late: false,
    furthest_stage: stage,
    lost_from_stage: null,
    closed_at: null,
    position: id * 1000,
    ...authored,
    ...extra,
  };
}

function column(
  stage: Stage,
  cards: Deal[],
  hidden = { count: 0, value: 0, expected: 0 },
): PipelineColumn {
  return {
    stage,
    label: stage,
    count: cards.length + hidden.count,
    value: cards.reduce((s, c) => s + c.value, 0) + hidden.value,
    expected: cards.reduce((s, c) => s + c.expected, 0) + hidden.expected,
    cards,
    has_more: hidden.count > 0,
  };
}

function board(): Pipeline {
  const columns = [
    column("new", [
      card(1, "new", 10_000, 10),
      card(2, "new", 5_000, 10, { is_late: true }),
    ]),
    column("qualified", [card(3, "qualified", 20_000, 40)]),
    column("proposal", []),
    column("negotiation", [card(4, "negotiation", 40_000, 75)]),
    // Won shows one card but counts 60, as when it's limited to 50.
    column("won", [card(5, "won", 7_000, 100)], {
      count: 59,
      value: 593_000,
      expected: 593_000,
    }),
    column("lost", [card(6, "lost", 3_333.33, 0)]),
  ];
  return {
    columns,
    open: { count: 4, value: 75_000, expected: 39_500, late_count: 1 },
  };
}

const col = (b: Pipeline, stage: Stage) =>
  b.columns.find((c) => c.stage === stage)!;
const ids = (b: Pipeline, stage: Stage) => col(b, stage).cards.map((c) => c.id);
const totals = (c: PipelineColumn) => ({
  count: c.count,
  value: c.value,
  expected: c.expected,
});

describe("moving between columns", () => {
  test("the card takes the new stage's probability and moves its totals", () => {
    const next = moveCard(board(), 1, "proposal", 0);
    expect(ids(next, "new")).toEqual([2]);
    expect(ids(next, "proposal")).toEqual([1]);
    const moved = col(next, "proposal").cards[0];
    expect(moved.stage).toBe("proposal");
    expect(moved.probability).toBe(50);
    expect(moved.expected).toBe(5000);
    expect(totals(col(next, "new"))).toEqual({
      count: 1,
      value: 5000,
      expected: 500,
    });
    expect(totals(col(next, "proposal"))).toEqual({
      count: 1,
      value: 10000,
      expected: 5000,
    });
    expect(next.open).toEqual({
      count: 4,
      value: 75_000,
      expected: 43_500,
      late_count: 1,
    });
  });

  test("dropping at a position inserts it there", () => {
    const next = moveCard(board(), 4, "new", 1);
    expect(ids(next, "new")).toEqual([1, 4, 2]);
    expect(col(next, "new").cards[1].probability).toBe(10);
  });

  test("to Won: counted in Won, out of the open totals, and no longer late", () => {
    const next = moveCard(board(), 2, "won", 0);
    expect(ids(next, "won")).toEqual([2, 5]);
    expect(totals(col(next, "won"))).toEqual({
      count: 61,
      value: 605_000,
      expected: 605_000,
    });
    expect(next.open).toEqual({
      count: 3,
      value: 70_000,
      expected: 39_000,
      late_count: 0,
    });
    expect(col(next, "won").cards[0].is_late).toBe(false);
  });

  test("to Lost: records the stage it was lost from, and adds nothing to expected", () => {
    const next = moveCard(board(), 4, "lost", 0);
    const lost = col(next, "lost");
    expect(lost.cards[0].lost_from_stage).toBe("negotiation");
    expect(totals(lost)).toEqual({ count: 2, value: 43_333.33, expected: 0 });
    expect(next.open.value).toBe(35_000);
    expect(next.open.expected).toBe(9_500);
  });

  test("totals in cents never pick up rounding errors", () => {
    let next = moveCard(board(), 6, "new", 0);
    next = moveCard(next, 6, "qualified", 0);
    next = moveCard(next, 6, "lost", 0);
    expect(col(next, "lost").value).toBe(3333.33);
    expect(col(next, "new").value).toBe(15_000);
    expect(col(next, "qualified").expected).toBe(8000);
  });
});

describe("moving within a column", () => {
  test("changes only its place, never its probability or the totals", () => {
    const before = board();
    const next = moveCard(before, 1, "new", 1);
    expect(ids(next, "new")).toEqual([2, 1]);
    expect(col(next, "new").cards[1].probability).toBe(10);
    expect(totals(col(next, "new"))).toEqual(totals(col(before, "new")));
    expect(next.open).toEqual(before.open);
  });

  test("a hand-set probability stays when the card moves within its column", () => {
    const next = moveCard(board(), 3, "qualified", 0);
    expect(col(next, "qualified").cards[0].probability).toBe(40);
  });
});

test("the cards either side of the drop, for the move request", () => {
  const next = moveCard(board(), 4, "new", 1);
  expect(placementAt(next, 4, "new")).toEqual({
    stage: "new",
    before_id: 1,
    after_id: 2,
  });
  expect(placementAt(next, 1, "new")).toEqual({
    stage: "new",
    before_id: null,
    after_id: 4,
  });
  expect(placementAt(next, 2, "new")).toEqual({
    stage: "new",
    before_id: 4,
    after_id: null,
  });
  const alone = moveCard(board(), 1, "proposal", 0);
  expect(placementAt(alone, 1, "proposal")).toEqual({
    stage: "proposal",
    before_id: null,
    after_id: null,
  });
});

test("each open stage's share of the open value", () => {
  expect(openShares(board())).toEqual([
    { stage: "new", share: 20 },
    { stage: "qualified", share: 27 },
    { stage: "proposal", share: 0 },
    { stage: "negotiation", share: 53 },
  ]);
});

describe("undoing a failed move", () => {
  test("only that card goes back, as it was, and later moves stay", () => {
    const start = board();
    const qualified = col(start, "qualified").cards[0]; // hand-set at 40%
    let now = moveCard(start, 3, "proposal", 0); // the move that will fail
    now = moveCard(now, 1, "negotiation", 0); // a later move that succeeds
    const undone = undoMove(now, qualified, "qualified", 0);
    expect(ids(undone, "qualified")).toEqual([3]);
    expect(ids(undone, "proposal")).toEqual([]);
    expect(ids(undone, "negotiation")).toEqual([1, 4]);
    expect(col(undone, "qualified").cards[0].probability).toBe(40);
    expect(totals(col(undone, "qualified"))).toEqual(
      totals(col(start, "qualified")),
    );
    expect(undone.open.value).toBe(start.open.value);
  });
});

describe("a refresh during a drag", () => {
  test("the order follows the new data and the dragged card keeps its place", () => {
    const dragging = {
      new: [2],
      qualified: [3, 1],
      proposal: [],
      negotiation: [4],
      won: [5],
      lost: [6],
    };
    // Meanwhile deal 4 moved to Proposal and a new deal 7 arrived in Qualified.
    const fresh = {
      new: [1, 2],
      qualified: [7, 3],
      proposal: [4],
      negotiation: [],
      won: [5],
      lost: [6],
    };
    expect(rebaseLists(fresh, dragging, 1)).toEqual({
      new: [2],
      qualified: [7, 3, 1],
      proposal: [4],
      negotiation: [],
      won: [5],
      lost: [6],
    });
  });
});
