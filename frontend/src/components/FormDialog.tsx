import type { FormEventHandler, ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useReturnFocus } from "./useReturnFocus";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  saving?: boolean;
  formError?: string | null;
  children: ReactNode;
}

/**
 * A form in a dialog (R24): the first field has focus when it opens, Enter submits,
 * Escape closes without saving, and focus goes back to whatever opened it.
 */
export function FormDialog({
  open,
  onOpenChange,
  title,
  submitLabel,
  onSubmit,
  saving,
  formError,
  children,
}: Props) {
  const focus = useReturnFocus();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog"
          aria-describedby={undefined}
          {...focus}
        >
          <Dialog.Title>{title}</Dialog.Title>
          <form className="form" onSubmit={onSubmit} noValidate>
            {formError ? (
              <div className="form-error" role="alert">
                {formError}
              </div>
            ) : null}
            {children}
            <div className="dialog-actions">
              <Dialog.Close asChild>
                <button type="button" className="btn secondary">
                  Cancel
                </button>
              </Dialog.Close>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? "Saving…" : submitLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
