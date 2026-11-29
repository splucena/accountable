import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Mail,
  Pencil,
  Phone,
  RotateCcw,
  StickyNote,
  Trash2,
} from "lucide-react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { ActivityForm } from "./ActivityForm";
import { useToast } from "./Toasts";
import { useDeleteRecord, useMarkDone } from "../hooks/records";
import { errorMessage } from "../lib/api";
import { byWho, followUpLabel, when } from "../lib/format";
import type { Activity, ActivityType } from "../lib/types";
import { useReturnFocus } from "./useReturnFocus";

const ICONS: Record<ActivityType, typeof Phone> = {
  note: StickyNote,
  call: Phone,
  email: Mail,
  system: ArrowRight,
};
const TYPE_LABELS: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  system: "Update",
};

interface Props {
  items: Activity[];
  /** The record whose page this is, so its own link isn't repeated on every entry. */
  hide: "contact" | "deal";
  empty: string;
}

/** A record's timeline, newest first (R27). System entries are smaller and muted (Decision 7). */
export function Timeline({ items, hide, empty }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const markDone = useMarkDone();
  const remove = useDeleteRecord("activities");
  const toast = useToast();
  const focus = useReturnFocus();

  if (items.length === 0) return <p className="empty-line">{empty}</p>;

  return (
    <>
      <ol className="timeline" aria-label="Timeline">
        {items.map((item) => {
          const Icon = ICONS[item.type];
          const other = hide === "contact" ? item.deal : item.contact;
          const otherPath = hide === "contact" ? "deals" : "contacts";
          return (
            <li
              key={item.id}
              className={item.type === "system" ? "system" : undefined}
            >
              <span className="badge" title={TYPE_LABELS[item.type]}>
                <Icon size={item.type === "system" ? 13 : 15} aria-hidden />
                <span className="visually-hidden">
                  {TYPE_LABELS[item.type]}
                </span>
              </span>
              <div>
                <div className="row">
                  <div className="t">{item.description}</div>
                  {item.editable ? (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn icon"
                        aria-label={`Edit "${item.description}"`}
                        onClick={() => setEditing(item)}
                      >
                        <Pencil size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn icon danger-hover"
                        aria-label={`Delete "${item.description}"`}
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </div>
                  ) : null}
                </div>
                <div className="m">
                  <span>{when(item.occurred_at)}</span>
                  <span aria-hidden>·</span>
                  <span className="by">by {byWho(item)}</span>
                  {other ? (
                    <>
                      <span aria-hidden>·</span>
                      <Link to={`/${otherPath}/${other.id}`}>{other.name}</Link>
                    </>
                  ) : null}
                  {item.follow_up_state ? (
                    <>
                      <span className={`chip ${item.follow_up_state}`}>
                        {item.follow_up_state === "done"
                          ? "Follow-up done"
                          : `Follow-up: ${followUpLabel(item.follow_up_state, item.follow_up_date)}`}
                      </span>
                      <button
                        type="button"
                        className="btn secondary small"
                        onClick={() =>
                          markDone.mutate(
                            { id: item.id, done: !item.follow_up_done },
                            {
                              onError: (error) =>
                                toast.fail(errorMessage(error)),
                            },
                          )
                        }
                      >
                        {item.follow_up_done ? (
                          <RotateCcw size={12} aria-hidden />
                        ) : (
                          <Check size={12} aria-hidden />
                        )}
                        {item.follow_up_done ? "Reopen" : "Mark done"}
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <ActivityForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        activity={editing}
      />
      <AlertDialog.Root
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="overlay" />
          <AlertDialog.Content className="dialog" {...focus}>
            <AlertDialog.Title>Delete this activity?</AlertDialog.Title>
            <AlertDialog.Description className="dialog-text">
              “{deleting?.description}” will be removed from every timeline it's
              on. This can't be undone.
            </AlertDialog.Description>
            <div className="dialog-actions">
              <AlertDialog.Cancel asChild>
                <button type="button" className="btn secondary">
                  Cancel
                </button>
              </AlertDialog.Cancel>
              <button
                type="button"
                className="btn danger"
                onClick={() =>
                  deleting &&
                  remove.mutate(deleting.id, {
                    onSuccess: () => setDeleting(null),
                    onError: (error) => toast.fail(errorMessage(error)),
                  })
                }
              >
                Delete activity
              </button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
}
