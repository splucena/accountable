import { expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DealForm } from "./DealForm";
import { mockApi, renderWithProviders } from "../test/render";
import type { Deal } from "../lib/types";
import { authored } from "../test/fixtures";

const deal: Deal = {
  id: 12,
  name: "Route planning licences",
  organization: { id: 3, name: "Halvorsen Logistics" },
  contact: { id: 7, name: "Priya Raman" },
  contact_initials: "PR",
  stage: "proposal",
  value: 39500,
  probability: 40,
  expected: 15800,
  close_date: "2026-11-25",
  is_late: false,
  furthest_stage: "proposal",
  lost_from_stage: null,
  closed_at: null,
  position: 1000,
  ...authored,
};

function renderForm() {
  const calls = mockApi({
    "PUT /deals/12": (_url: string, init?: RequestInit) => ({
      ...deal,
      ...JSON.parse(String(init?.body)),
    }),
  });
  const onOpenChange = vi.fn();
  renderWithProviders(
    <DealForm open onOpenChange={onOpenChange} deal={deal} />,
  );
  return { calls, onOpenChange };
}

test("a hand-set probability shows until the stage changes", async () => {
  renderForm();
  expect(await screen.findByLabelText("Probability of close")).toHaveValue(40);
});

test("changing the stage fills in its probability (Concern 9)", async () => {
  renderForm();
  const stage = await screen.findByLabelText("Stage");
  await userEvent.selectOptions(stage, "negotiation");
  expect(screen.getByLabelText("Probability of close")).toHaveValue(75);
  await userEvent.selectOptions(stage, "won");
  expect(screen.getByLabelText("Probability of close")).toHaveValue(100);
  await userEvent.selectOptions(stage, "new");
  expect(screen.getByLabelText("Probability of close")).toHaveValue(10);
});

test("a probability typed after the stage change is what's saved", async () => {
  const { calls, onOpenChange } = renderForm();
  await userEvent.selectOptions(
    await screen.findByLabelText("Stage"),
    "negotiation",
  );
  const probability = screen.getByLabelText("Probability of close");
  await userEvent.clear(probability);
  await userEvent.type(probability, "60");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() =>
    expect(calls.find((c) => c.method === "PUT")).toBeDefined(),
  );
  expect(calls.find((c) => c.method === "PUT")?.body).toEqual({
    name: "Route planning licences",
    organization_id: 3,
    contact_id: 7,
    stage: "negotiation",
    value: 39500,
    probability: 60,
    close_date: "2026-11-25",
  });
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
});

test("bad values are caught before anything is sent", async () => {
  const { calls } = renderForm();
  const probability = await screen.findByLabelText("Probability of close");
  await userEvent.clear(probability);
  await userEvent.type(probability, "120");
  await userEvent.clear(screen.getByLabelText("Value"));
  await userEvent.type(screen.getByLabelText("Value"), "-1");
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(
    await screen.findByText("Enter a probability from 0 to 100."),
  ).toBeInTheDocument();
  expect(screen.getByText("Enter a value of 0 or more.")).toBeInTheDocument();
  expect(calls.filter((c) => c.method === "PUT")).toEqual([]);
});
