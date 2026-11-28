import { useEffect, useEffectEvent } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError, errorMessage } from "../lib/api";

/** The backend's field names that differ from the form's. */
const FIELD_NAMES: Record<string, string> = {
  organization_id: "organization",
  contact_id: "contact",
  deal_id: "deal",
};

/**
 * Show the backend's messages beside their fields. Returns a message for the
 * top of the form when the error isn't about a field.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: string[],
): string | null {
  if (error instanceof ApiError && Object.keys(error.fieldErrors).length) {
    let shown = false;
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      const name = FIELD_NAMES[field] ?? field;
      if (fields.includes(name)) {
        setError(name as Path<T>, { message });
        shown = true;
      }
    }
    if (shown) return null;
    return Object.values(error.fieldErrors).join(" ");
  }
  return errorMessage(error);
}

/** Empty text becomes null for the API. */
export const orNull = (value: string) =>
  value.trim() === "" ? null : value.trim();

/** Enter in a text area submits the form; Shift+Enter starts a new line (R24). */
export function submitOnEnter(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.nativeEvent.isComposing
  ) {
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }
}

/** Run `onOpen` each time a dialog opens, and not again while it stays open. */
export function useOnOpen(open: boolean, onOpen: () => void) {
  const runOnOpen = useEffectEvent(onOpen);
  useEffect(() => {
    if (open) runOnOpen();
  }, [open]);
}
