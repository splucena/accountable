import { Link } from "react-router-dom";
import { ArrowRight, Mail, Phone, StickyNote } from "lucide-react";
import { when } from "../../lib/format";
import type { Activity, ActivityType } from "../../lib/types";

const ICONS: Record<ActivityType, typeof Phone> = {
  note: StickyNote,
  call: Phone,
  email: Mail,
  system: ArrowRight,
};

/** The 10 latest activities of any kind, each linking to its contact or deal (R43). */
export function ActivityTimeline({
  items,
  today,
}: {
  items: Activity[];
  today: string;
}) {
  return (
    <section className="panel" aria-label="Recent activity">
      <div className="head-line">
        <h2>Recent activity</h2>
        <Link className="link-button" to="/deals">
          View deals
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="empty-line">Nothing has happened yet.</p>
      ) : null}
      <ol className="timeline">
        {items.map((item) => {
          const Icon = ICONS[item.type];
          return (
            <li
              key={item.id}
              className={item.type === "system" ? "dash-system" : undefined}
            >
              <span
                className="badge"
                style={
                  item.type === "system"
                    ? {
                        background: "var(--midnight)",
                        color: "var(--sea-green)",
                        boxShadow: "none",
                      }
                    : undefined
                }
              >
                <Icon size={15} aria-hidden />
              </span>
              <div>
                <div className="t">{item.description}</div>
                <div className="m">
                  {item.contact ? (
                    <Link to={`/contacts/${item.contact.id}`}>
                      {item.contact.name}
                    </Link>
                  ) : null}
                  {item.contact && item.deal ? (
                    <span aria-hidden>·</span>
                  ) : null}
                  {item.deal ? (
                    <Link to={`/deals/${item.deal.id}`}>{item.deal.name}</Link>
                  ) : null}
                  <span aria-hidden>·</span>
                  <span>{when(item.occurred_at, today)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
