import { useState } from "react";
import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormDialog } from "./FormDialog";

function Harness({ onSubmit }: { onSubmit: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Add organization
      </button>
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Add organization"
        submitLabel="Save organization"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
          setOpen(false);
        }}
      >
        <label htmlFor="name">Name</label>
        <input id="name" />
        <label htmlFor="website">Website</label>
        <input id="website" />
      </FormDialog>
    </>
  );
}

test("the first field has focus when the dialog opens (R24)", async () => {
  render(<Harness onSubmit={vi.fn()} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Add organization" }),
  );
  expect(
    await screen.findByRole("dialog", { name: "Add organization" }),
  ).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
});

test("Tab moves between fields and Enter submits", async () => {
  const onSubmit = vi.fn();
  render(<Harness onSubmit={onSubmit} />);
  await userEvent.click(
    screen.getByRole("button", { name: "Add organization" }),
  );
  await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
  await userEvent.keyboard("Saltmarsh");
  await userEvent.tab();
  expect(screen.getByLabelText("Website")).toHaveFocus();
  await userEvent.keyboard("saltmarsh.com{Enter}");
  expect(onSubmit).toHaveBeenCalledOnce();
});

test("Escape closes without saving, and focus returns to the opening button", async () => {
  const onSubmit = vi.fn();
  render(<Harness onSubmit={onSubmit} />);
  const opener = screen.getByRole("button", { name: "Add organization" });
  await userEvent.click(opener);
  await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
  await userEvent.keyboard("Half typed{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(onSubmit).not.toHaveBeenCalled();
  await waitFor(() => expect(opener).toHaveFocus());
});
