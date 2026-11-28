// Pure functions for the board: moving a card in the client's copy of the columns,
// and the totals that follow, so the figures change as soon as a card drops (R35).
import { defaultProbability, isOpen } from "./stages";
import type { Deal, Pipeline, PipelineColumn, Stage } from "./types";

const toCents = (dollars: number) => Math.round(dollars * 100);
const toDollars = (cents: number) => cents / 100;
const expectedCents = (deal: Pick<Deal, "value" | "probability">) =>
  Math.round((toCents(deal.value) * deal.probability) / 100);

export interface Placement {
  stage: Stage;
  /** The card above the drop, if any. */
  before_id: number | null;
  /** The card below the drop, if any. */
  after_id: number | null;
}

/** Where a card is in the board's copy, or null. */
export function findCard(
  board: Pipeline,
  dealId: number,
): { stage: Stage; index: number; card: Deal } | null {
  for (const column of board.columns) {
    const index = column.cards.findIndex((card) => card.id === dealId);
    if (index >= 0)
      return { stage: column.stage, index, card: column.cards[index] };
  }
  return null;
}

/** The card as it will be after moving to `stage`: the stage's probability on a stage change (R17). */
export function movedCard(card: Deal, stage: Stage): Deal {
  if (card.stage === stage) return card;
  const probability = defaultProbability(stage);
  return {
    ...card,
    stage,
    probability,
    expected: toDollars(expectedCents({ value: card.value, probability })),
    // Closing clears "late"; reopening sets no new close date, so the server's reply decides.
    is_late: isOpen(stage) ? card.is_late && isOpen(card.stage) : false,
    lost_from_stage: stage === "lost" ? card.stage : null,
  };
}

function adjust(
  column: PipelineColumn,
  valueCents: number,
  expected: number,
  count: number,
): PipelineColumn {
  return {
    ...column,
    count: column.count + count,
    value: toDollars(toCents(column.value) + valueCents),
    expected: toDollars(toCents(column.expected) + expected),
  };
}

/** The open pipeline's totals, from the open columns (Won and Lost aren't counted). */
export function openTotals(
  columns: PipelineColumn[],
  lateCount: number,
): Pipeline["open"] {
  const open = columns.filter((c) => isOpen(c.stage));
  return {
    count: open.reduce((sum, c) => sum + c.count, 0),
    value: toDollars(open.reduce((sum, c) => sum + toCents(c.value), 0)),
    expected: toDollars(open.reduce((sum, c) => sum + toCents(c.expected), 0)),
    late_count: lateCount,
  };
}

/**
 * Move a card to `toIndex` in `toStage`'s column, adjusting every total that changes.
 * The column totals come from the server and count cards Won and Lost may hide,
 * so they're adjusted by the moved card rather than worked out from the cards shown.
 * `as` puts that exact card in place of the moved one, to undo a move.
 */
export function moveCard(
  board: Pipeline,
  dealId: number,
  toStage: Stage,
  toIndex: number,
  as?: Deal,
): Pipeline {
  const found = findCard(board, dealId);
  if (!found) return board;
  const { card, stage: fromStage } = found;
  const moved = as ?? movedCard(card, toStage);
  const valueCents = toCents(card.value);

  const columns = board.columns.map((column) => {
    let next = column;
    if (column.stage === fromStage) {
      next = { ...next, cards: next.cards.filter((c) => c.id !== dealId) };
      if (fromStage !== toStage)
        next = adjust(next, -valueCents, -expectedCents(card), -1);
    }
    if (column.stage === toStage) {
      const cards = [...next.cards];
      cards.splice(Math.max(0, Math.min(toIndex, cards.length)), 0, moved);
      next = { ...next, cards };
      if (fromStage !== toStage)
        next = adjust(next, valueCents, expectedCents(moved), 1);
    }
    return next;
  });

  const lateCount =
    board.open.late_count - (card.is_late ? 1 : 0) + (moved.is_late ? 1 : 0);
  return { columns, open: openTotals(columns, lateCount) };
}

/**
 * Undo one failed move on the board as it is now: only that card goes back, to where it
 * was and as it was, so moves made since are kept.
 */
export function undoMove(
  board: Pipeline,
  original: Deal,
  fromStage: Stage,
  fromIndex: number,
): Pipeline {
  if (!findCard(board, original.id)) return board;
  return moveCard(board, original.id, fromStage, fromIndex, original);
}

/** The cards either side of `index` in a column, for the move request. */
export function placementAt(
  board: Pipeline,
  dealId: number,
  stage: Stage,
): Placement {
  const column = board.columns.find((c) => c.stage === stage);
  const cards = column?.cards ?? [];
  const index = cards.findIndex((c) => c.id === dealId);
  return {
    stage,
    before_id: index > 0 ? cards[index - 1].id : null,
    after_id:
      index >= 0 && index < cards.length - 1 ? cards[index + 1].id : null,
  };
}

/** Each open stage's share of the open value, as a whole percentage. */
export function openShares(board: Pipeline): { stage: Stage; share: number }[] {
  const total = board.open.value;
  return board.columns
    .filter((c) => isOpen(c.stage))
    .map((c) => ({
      stage: c.stage,
      share: total > 0 ? Math.round((c.value / total) * 100) : 0,
    }));
}
