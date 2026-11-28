import { forwardRef, type CSSProperties, type HTMLAttributes } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { day, money, percent } from "../../lib/format";
import { isOpen, stage as stageInfo } from "../../lib/stages";
import type { Deal } from "../../lib/types";

interface ViewProps extends HTMLAttributes<HTMLDivElement> {
  deal: Deal;
  dragging?: boolean;
  overlay?: boolean;
}

/** What a card shows (R32): name, organization, contact, value, probability, close date, Late. */
export const DealCardView = forwardRef<HTMLDivElement, ViewProps>(
  function DealCardView({ deal, dragging, overlay, className, ...rest }, ref) {
    const info = stageInfo(deal.stage);
    const open = isOpen(deal.stage);
    const classes = [
      "card",
      deal.is_late ? "late" : "",
      dragging ? "dragging" : "",
      overlay ? "overlay" : "",
      className ?? "",
    ];
    return (
      <div
        ref={ref}
        className={classes.join(" ").trim()}
        data-deal-id={deal.id}
        {...rest}
      >
        <div className="row1">
          <div style={{ minWidth: 0 }}>
            <div className="n">{deal.name}</div>
            <div className="o">
              {deal.organization?.name ?? "No organization"}
            </div>
          </div>
          {deal.contact_initials ? (
            <span className="av" title={deal.contact?.name}>
              {deal.contact_initials}
            </span>
          ) : null}
        </div>
        <div className="val">{money(deal.value)}</div>
        {open ? (
          <>
            <div className="prob">
              <span className="track">
                <i
                  style={{
                    width: `${deal.probability}%`,
                    background: info.color,
                  }}
                />
              </span>
              <span>{percent(deal.probability)}</span>
            </div>
            <div className="foot">
              <span className="date">
                <CalendarDays size={13} aria-hidden />
                <span className="visually-hidden">Closes </span>
                {day(deal.close_date)}
              </span>
              {deal.is_late ? <span className="chip late">Late</span> : null}
            </div>
          </>
        ) : (
          <div className="foot">
            <span className="date">
              {info.label} {day(deal.close_date)}
            </span>
            {deal.stage === "lost" && deal.lost_from_stage ? (
              <span className="tagc">
                At {stageInfo(deal.lost_from_stage).label}
              </span>
            ) : null}
          </div>
        )}
      </div>
    );
  },
);

/** A card that can be dragged with the mouse or moved with the keyboard, and opened with a click or Enter (R36). */
export function DealCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: deal.id, data: { stage: deal.stage } });
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const open = () => navigate(`/deals/${deal.id}`);

  return (
    <DealCardView
      ref={setNodeRef}
      deal={deal}
      dragging={isDragging}
      style={style}
      {...attributes}
      {...listeners}
      aria-label={`${deal.name}, ${deal.organization?.name ?? "no organization"}, ${money(deal.value)}${deal.is_late ? ", late" : ""}`}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isDragging) {
          event.preventDefault();
          open();
          return;
        }
        listeners?.onKeyDown?.(event);
      }}
    />
  );
}
