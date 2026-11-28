import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDelete, deleteMessage } from "./ConfirmDelete";
import { mockApi, renderWithProviders } from "../test/render";

describe("the message names the linked records and what happens to them (R12)", () => {
  test("organization", () => {
    expect(
      deleteMessage("organization", {
        name: "Northwind",
        contacts: 4,
        deals: 3,
      }),
    ).toBe("Its 4 contacts and 3 deals will be kept, with no organization.");
    expect(
      deleteMessage("organization", {
        name: "Northwind",
        contacts: 1,
        deals: 0,
      }),
    ).toBe("Its 1 contact will be kept, with no organization.");
    expect(
      deleteMessage("organization", {
        name: "Northwind",
        contacts: 0,
        deals: 0,
      }),
    ).toBe("It has no contacts or deals.");
  });

  test("contact", () => {
    expect(
      deleteMessage("contact", {
        name: "Priya",
        deals: 2,
        activities_deleted: 5,
        activities_kept: 1,
      }),
    ).toBe(
      "The 2 deals it's the main contact on will be kept, with no main contact. Its 5 activities will be deleted. " +
        "1 activity also linked to a deal will stay with the deal.",
    );
    expect(
      deleteMessage("contact", {
        name: "Priya",
        deals: 0,
        activities_deleted: 0,
        activities_kept: 0,
      }),
    ).toBe("Nothing else is linked to it.");
  });

  test("deal", () => {
    expect(
      deleteMessage("deal", {
        name: "Brand refresh",
        activities_deleted: 1,
        activities_kept: 3,
      }),
    ).toBe(
      "Its 1 activity will be deleted. 3 activities also linked to a contact will stay with the contact.",
    );
  });
});

test("the dialog shows the counts and deletes only when confirmed", async () => {
  mockApi({
    "GET /organizations/7/delete-impact": {
      name: "Northwind Traders",
      contacts: 4,
      deals: 3,
    },
  });
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  const onOpenChange = vi.fn();
  renderWithProviders(
    <ConfirmDelete
      kind="organization"
      id={7}
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    />,
  );

  expect(
    await screen.findByRole("heading", { name: "Delete Northwind Traders?" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      /Its 4 contacts and 3 deals will be kept, with no organization\./,
    ),
  ).toBeInTheDocument();
  expect(onConfirm).not.toHaveBeenCalled();

  await userEvent.click(
    screen.getByRole("button", { name: "Delete organization" }),
  );
  await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

test("Cancel deletes nothing", async () => {
  mockApi({
    "GET /deals/2/delete-impact": {
      name: "Brand refresh",
      activities_deleted: 0,
      activities_kept: 0,
    },
  });
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  renderWithProviders(
    <ConfirmDelete
      kind="deal"
      id={2}
      open
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
    />,
  );
  await screen.findByRole("heading", { name: "Delete Brand refresh?" });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  expect(onConfirm).not.toHaveBeenCalled();
});
