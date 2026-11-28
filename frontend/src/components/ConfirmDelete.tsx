import { useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useQuery } from "@tanstack/react-query";
import { api, errorMessage } from "../lib/api";
import { useReturnFocus } from "./useReturnFocus";
import type { DeleteImpact } from "../lib/types";

export type DeleteKind = "organization" | "contact" | "deal";

const PATHS: Record<DeleteKind, string> = {
  organization: "organizations",
  contact: "contacts",
  deal: "deals",
};

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** What happens to the linked records, with their counts (R12, R19 to R21). */
export function deleteMessage(kind: DeleteKind, impact: DeleteImpact): string {
  if (kind === "organization") return organizationMessage(impact);
  const sentences = [
    kind === "contact" ? mainContactSentence(impact.deals ?? 0) : "",
    ...activitySentences(kind, impact),
  ].filter(Boolean);
  return sentences.length
    ? sentences.join(" ")
    : "Nothing else is linked to it.";
}

function organizationMessage(impact: DeleteImpact): string {
  const contacts = impact.contacts ?? 0;
  const deals = impact.deals ?? 0;
  if (!contacts && !deals) return "It has no contacts or deals.";
  const parts = [
    contacts ? count(contacts, "contact", "contacts") : "",
    deals ? count(deals, "deal", "deals") : "",
  ].filter(Boolean);
  return `Its ${parts.join(" and ")} will be kept, with no organization.`;
}

function mainContactSentence(deals: number): string {
  if (!deals) return "";
  return `${deals === 1 ? "The deal" : `The ${deals} deals`} it's the main contact on will be kept, with no main contact.`;
}

function activitySentences(kind: DeleteKind, impact: DeleteImpact): string[] {
  const deleted = impact.activities_deleted ?? 0;
  const kept = impact.activities_kept ?? 0;
  const other = kind === "contact" ? "deal" : "contact";
  return [
    deleted
      ? `${deleted === 1 ? "Its 1 activity" : `Its ${deleted} activities`} will be deleted.`
      : "",
    kept
      ? `${count(kept, "activity", "activities")} also linked to a ${other} will stay with the ${other}.`
      : "",
  ];
}

interface Props {
  kind: DeleteKind;
  id: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<unknown>;
}

/** Delete asks first, and says what happens to the linked records (R12). */
export function ConfirmDelete({
  kind,
  id,
  open,
  onOpenChange,
  onConfirm,
}: Props) {
  const focus = useReturnFocus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const impact = useQuery({
    queryKey: [PATHS[kind], id, "delete-impact"],
    queryFn: () => api.get<DeleteImpact>(`/${PATHS[kind]}/${id}/delete-impact`),
    enabled: open,
    staleTime: 0,
  });

  const name = impact.data?.name ?? `this ${kind}`;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dialog" {...focus}>
          <AlertDialog.Title>Delete {name}?</AlertDialog.Title>
          <AlertDialog.Description className="dialog-text">
            {impact.isLoading
              ? "Checking what's linked to it…"
              : impact.data
                ? deleteMessage(kind, impact.data)
                : ""}{" "}
            This can't be undone.
          </AlertDialog.Description>
          {error ? (
            <div className="form-error" role="alert" style={{ marginTop: 12 }}>
              {error}
            </div>
          ) : null}
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="btn secondary">
                Cancel
              </button>
            </AlertDialog.Cancel>
            <button
              type="button"
              className="btn danger"
              onClick={confirm}
              disabled={busy || impact.isLoading}
            >
              {busy ? "Deleting…" : `Delete ${kind}`}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
