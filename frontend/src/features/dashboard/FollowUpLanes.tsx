import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { useToast } from "../../components/Toasts";
import { useMarkDone } from "../../hooks/records";
import { errorMessage } from "../../lib/api";
import { followUpLabel } from "../../lib/format";
import type { Activity, Dashboard } from "../../lib/types";

const LANES = [
  { key: "overdue", title: "Overdue", empty: "Nothing overdue." },
  { key: "today", title: "Due today", empty: "Nothing due today." },
  { key: "upcoming", title: "Coming up", empty: "Nothing in the next 7 days." },
] as const;

/** Open follow-ups in three lanes, overdue first, each with Done and a link to its record (R44). */
export function FollowUpLanes({
  followUps,
  today,
}: {
  followUps: Dashboard["follow_ups"];
  today: string;
}) {
  const markDone = useMarkDone();
  const toast = useToast();

  function done(item: Activity) {
    markDone.mutate(
      { id: item.id, done: true },
      { onError: (error) => toast.fail(errorMessage(error)) },
    );
  }

  return (
    <section className="panel" aria-labelledby="follow-ups-title">
      <div className="head-line">
        <div>
          <h2 id="follow-ups-title">Follow-ups</h2>
          <p className="note">Open follow-ups for the next 7 days</p>
        </div>
      </div>
      <div className="lanes">
        {LANES.map((lane) => {
          const items = followUps[lane.key];
          return (
            <section
              key={lane.key}
              className={`lane ${lane.key}`}
              aria-label={lane.title}
              data-testid={`lane-${lane.key}`}
            >
              <h3>
                {lane.title} <span className="c">{items.length}</span>
              </h3>
              {items.length === 0 ? (
                <div className="empty">{lane.empty}</div>
              ) : null}
              {items.map((item) => (
                <article className="fc" key={item.id}>
                  <div className="t">{item.description}</div>
                  <div className="m">
                    {item.contact ? (
                      <Link to={`/contacts/${item.contact.id}`}>
                        {item.contact.name}
                      </Link>
                    ) : null}
                    {item.contact && item.deal ? " · " : null}
                    {item.deal ? (
                      <Link to={`/deals/${item.deal.id}`}>
                        {item.deal.name}
                      </Link>
                    ) : null}
                  </div>
                  <div className="f">
                    <span className="d">
                      {followUpLabel(
                        item.follow_up_state,
                        item.follow_up_date,
                        today,
                      )}
                    </span>
                    <button
                      type="button"
                      className="mark-done"
                      onClick={() => done(item)}
                      aria-label={`Mark "${item.description}" done`}
                    >
                      <Check size={13} aria-hidden /> Done
                    </button>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </section>
  );
}
