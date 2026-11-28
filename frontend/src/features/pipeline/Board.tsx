// The board: six columns, cards that drag between and within them with the mouse or keyboard (R33).
import { useEffect, useMemo, useRef, useState } from "react";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Column } from "./Column";
import { DealCardView } from "./DealCard";
import { STAGES, stage as stageInfo } from "../../lib/stages";
import type { Deal, Pipeline, Stage } from "../../lib/types";

type Lists = Record<Stage, number[]>;

interface Props {
  board: Pipeline;
  onMove: (dealId: number, stage: Stage, index: number) => void;
  onAdd: (stage: Stage) => void;
  showingAll: boolean;
  onToggleAll: () => void;
}

/**
 * Arrow keys while moving a card: Left and Right go to the top of the next column,
 * Up and Down move it within its column.
 */
const coordinateGetter: KeyboardCoordinateGetter = (event, args) => {
  if (event.code !== "ArrowRight" && event.code !== "ArrowLeft")
    return sortableKeyboardCoordinates(event, args);
  const { collisionRect, droppableRects } = args.context;
  if (!collisionRect) return undefined;
  const centre = collisionRect.left + collisionRect.width / 2;
  const columns = STAGES.map((s) =>
    droppableRects.get(`column-${s.key}`),
  ).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const target =
    event.code === "ArrowRight"
      ? columns.find((r) => r.left > centre)
      : [...columns].reverse().find((r) => r.left + r.width < centre);
  if (!target) return undefined;
  event.preventDefault();
  return {
    x: target.left + (target.width - collisionRect.width) / 2,
    y: target.top + 2,
  };
};

function listsOf(board: Pipeline): Lists {
  return Object.fromEntries(
    board.columns.map((c) => [c.stage, c.cards.map((card) => card.id)]),
  ) as Lists;
}

/**
 * The board's latest card order, with the dragged card kept where the drag has it, so a
 * refresh that lands mid-drag doesn't leave the drop working from an old order.
 */
export function rebaseLists(
  fresh: Lists,
  dragging: Lists,
  activeId: number,
): Lists {
  const stage = containerOf(activeId, dragging);
  const next = Object.fromEntries(
    Object.entries(fresh).map(([s, ids]) => [
      s,
      ids.filter((id) => id !== activeId),
    ]),
  ) as Lists;
  if (!stage || !next[stage]) return fresh;
  // Keep it just below the card it was under, if that card is still in the column.
  const was = dragging[stage].indexOf(activeId);
  const above = was > 0 ? next[stage].indexOf(dragging[stage][was - 1]) : -1;
  const index =
    was === 0 ? 0 : above >= 0 ? above + 1 : Math.min(was, next[stage].length);
  next[stage].splice(index, 0, activeId);
  return next;
}

function containerOf(id: UniqueIdentifier, lists: Lists): Stage | null {
  if (typeof id === "string" && id.startsWith("column-"))
    return id.slice("column-".length) as Stage;
  return (
    (Object.keys(lists) as Stage[]).find((stage) =>
      lists[stage].includes(Number(id)),
    ) ?? null
  );
}

export function Board({
  board,
  onMove,
  onAdd,
  showingAll,
  onToggleAll,
}: Props) {
  // While a card is dragged, the columns' card order lives here; the totals stay as they
  // are until the card is dropped (R35).
  const [lists, setLists] = useState<Lists | null>(null);
  const listsRef = useRef<Lists | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const activeRef = useRef<number | null>(null);

  // New data during a drag (another move's save coming back): follow it.
  useEffect(() => {
    if (listsRef.current && activeRef.current !== null) {
      update(rebaseLists(listsOf(board), listsRef.current, activeRef.current));
    }
  }, [board]);

  const cardsById = useMemo(() => {
    const map = new Map<number, Deal>();
    for (const column of board.columns)
      for (const card of column.cards) map.set(card.id, card);
    return map;
  }, [board]);

  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      // Space picks a card up and puts it down; Enter opens the deal (R36).
      keyboardCodes: {
        start: ["Space"],
        cancel: ["Escape"],
        end: ["Space", "Enter"],
      },
    }),
  );

  function update(next: Lists | null) {
    listsRef.current = next;
    setLists(next);
  }

  function onDragStart(event: DragStartEvent) {
    activeRef.current = Number(event.active.id);
    setActiveId(Number(event.active.id));
    update(listsOf(board));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const current = listsRef.current;
    if (!over || !current) return;
    const from = containerOf(active.id, current);
    const to = containerOf(over.id, current);
    if (!from || !to || from === to) return;
    const id = Number(active.id);
    const target = current[to];
    const overIndex = target.indexOf(Number(over.id));
    const below =
      over.rect && active.rect.current.translated
        ? active.rect.current.translated.top >
          over.rect.top + over.rect.height / 2
        : false;
    const index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
    const next = {
      ...current,
      [from]: current[from].filter((cardId) => cardId !== id),
      [to]: [...target],
    };
    next[to].splice(index, 0, id);
    update(next);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const current = listsRef.current;
    const id = Number(active.id);
    update(null);
    activeRef.current = null;
    setActiveId(null);
    if (!over || !current) return;
    const to = containerOf(over.id, current);
    if (!to) return;
    let list = current[to];
    const overIndex = list.indexOf(Number(over.id));
    const activeIndex = list.indexOf(id);
    if (overIndex >= 0 && activeIndex >= 0 && overIndex !== activeIndex)
      list = arrayMove(list, activeIndex, overIndex);
    const index = list.indexOf(id);
    if (index < 0) return;
    onMove(id, to, index);
  }

  function onDragCancel() {
    update(null);
    activeRef.current = null;
    setActiveId(null);
  }

  const shown = lists ?? listsOf(board);
  const active = activeId !== null ? cardsById.get(activeId) : undefined;

  const name = (id: UniqueIdentifier) =>
    cardsById.get(Number(id))?.name ?? "the deal";
  const where = (id: UniqueIdentifier | undefined) => {
    if (id === undefined || !listsRef.current) return "";
    const stage = containerOf(id, listsRef.current);
    return stage ? stageInfo(stage).label : "";
  };
  const announcements: Announcements = {
    onDragStart: ({ active: a }) =>
      `Picked up ${name(a.id)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active: a, over }) =>
      over
        ? `${name(a.id)} is over ${where(over.id)}.`
        : `${name(a.id)} is no longer over a column.`,
    onDragEnd: ({ active: a, over }) =>
      over
        ? `${name(a.id)} was dropped in ${where(over.id)}.`
        : `${name(a.id)} was put back.`,
    onDragCancel: ({ active: a }) =>
      `Moving ${name(a.id)} was cancelled. It's back where it was.`,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "To move a deal, press Space to pick it up, use the arrow keys to move it, and press Space again to drop it. Press Enter to open it.",
        },
      }}
    >
      <div className="board-scroll">
        <div className="board">
          {board.columns.map((column) => (
            <Column
              key={column.stage}
              column={column}
              cards={(shown[column.stage] ?? [])
                .map((id) => cardsById.get(id))
                .filter((c): c is Deal => Boolean(c))}
              onAdd={() => onAdd(column.stage)}
              showingAll={showingAll}
              onToggleAll={onToggleAll}
            />
          ))}
        </div>
      </div>
      <DragOverlay>
        {active ? <DealCardView deal={active} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
