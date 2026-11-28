import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { DealCard } from "./DealCard";
import { moneyShort } from "../../lib/format";
import { isOpen } from "../../lib/stages";
import type { Deal, PipelineColumn } from "../../lib/types";

interface Props {
  column: PipelineColumn;
  cards: Deal[];
  onAdd: () => void;
  showingAll: boolean;
  onToggleAll: () => void;
}

export const columnId = (stage: string) => `column-${stage}`;

/** A stage's column: a solid header in its color with its figures, then its cards (R32, R35, R37). */
export function Column({
  column,
  cards,
  onAdd,
  showingAll,
  onToggleAll,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: columnId(column.stage),
    data: { stage: column.stage },
  });
  const open = isOpen(column.stage);
  const headingId = `${columnId(column.stage)}-name`;

  return (
    <section
      className={open ? undefined : "closed"}
      aria-labelledby={headingId}
      data-stage={column.stage}
    >
      <header className={`colhead stage-${column.stage}`}>
        <div className="top-l">
          <h2 className="name" id={headingId}>
            {column.label}
            <span className="cnt" data-testid="column-count">
              {column.count}
            </span>
          </h2>
          {open ? (
            <button
              type="button"
              className="plus"
              aria-label={`Add deal in ${column.label}`}
              onClick={onAdd}
            >
              <Plus size={16} aria-hidden />
            </button>
          ) : null}
        </div>
        <div className="vals">
          <div>
            <small>Value</small>
            <span
              data-testid="column-value"
              title={`$${column.value.toLocaleString("en-US")}`}
            >
              {moneyShort(column.value)}
            </span>
          </div>
          <div>
            <small>Expected</small>
            <span
              data-testid="column-expected"
              title={`$${column.expected.toLocaleString("en-US")}`}
            >
              {moneyShort(column.expected)}
            </span>
          </div>
        </div>
      </header>
      <SortableContext
        id={columnId(column.stage)}
        items={cards.map((c) => c.id)}
        strategy={verticalListSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`cards${isOver ? " over" : ""}`}
          data-testid={`cards-${column.stage}`}
        >
          {cards.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>
      {column.has_more || (showingAll && !open && column.count > 50) ? (
        <button
          type="button"
          className="showall"
          onClick={onToggleAll}
          style={{ marginTop: 10 }}
        >
          {showingAll ? "Show the latest 50" : `Show all ${column.count}`}
        </button>
      ) : null}
    </section>
  );
}
