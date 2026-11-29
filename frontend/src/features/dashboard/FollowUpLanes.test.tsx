import { expect, test } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FollowUpLanes } from "./FollowUpLanes";
import { mockApi, renderWithProviders } from "../../test/render";
import type { Activity, FollowUpState } from "../../lib/types";
import { authored } from "../../test/fixtures";

function followUp(
  id: number,
  description: string,
  state: FollowUpState,
  date: string,
): Activity {
  return {
    id,
    type: "call",
    description,
    occurred_at: "2026-11-10T09:00:00",
    contact: { id: 1, name: "Priya Raman" },
    deal: { id: 2, name: "Route planning licences" },
    follow_up_date: date,
    follow_up_done: false,
    follow_up_state: state,
    editable: true,
    ...authored,
  };
}

const lanes = {
  overdue: [
    followUp(1, "Send revised quote", "overdue", "2026-11-15"),
    followUp(2, "Call back", "overdue", "2026-11-17"),
  ],
  today: [followUp(3, "Confirm pilot scope", "today", "2026-11-18")],
  upcoming: [
    followUp(4, "Demo for the finance team", "upcoming", "2026-11-23"),
  ],
};

test("follow-ups land in the lane the backend gave them, with counts and labels", () => {
  mockApi({});
  renderWithProviders(<FollowUpLanes followUps={lanes} today="2026-11-18" />);
  const overdue = screen.getByRole("region", { name: "Overdue" });
  expect(within(overdue).getByRole("heading")).toHaveTextContent("Overdue 2");
  expect(within(overdue).getByText("Send revised quote")).toBeInTheDocument();
  expect(within(overdue).getByText("3 days overdue")).toBeInTheDocument();
  expect(within(overdue).getByText("1 day overdue")).toBeInTheDocument();

  const today = screen.getByRole("region", { name: "Due today" });
  expect(within(today).getByText("Confirm pilot scope")).toBeInTheDocument();
  expect(within(today).getByRole("article")).toHaveTextContent("Due today");

  const upcoming = screen.getByRole("region", { name: "Coming up" });
  expect(within(upcoming).getByText("Due Mon 23 Nov")).toBeInTheDocument();
  expect(
    within(upcoming).getByRole("link", { name: "Route planning licences" }),
  ).toHaveAttribute("href", "/deals/2");
  expect(
    within(upcoming).getByRole("link", { name: "Priya Raman" }),
  ).toHaveAttribute("href", "/contacts/1");
});

test("an empty lane says so", () => {
  mockApi({});
  renderWithProviders(
    <FollowUpLanes followUps={{ ...lanes, today: [] }} today="2026-11-18" />,
  );
  expect(
    within(screen.getByRole("region", { name: "Due today" })).getByText(
      "Nothing due today.",
    ),
  ).toBeInTheDocument();
});

test("Done marks the follow-up done through the API", async () => {
  const calls = mockApi({
    "POST /activities/3/done": {
      ...lanes.today[0],
      follow_up_done: true,
      follow_up_state: "done",
    },
  });
  renderWithProviders(<FollowUpLanes followUps={lanes} today="2026-11-18" />);
  await userEvent.click(
    screen.getByRole("button", { name: 'Mark "Confirm pilot scope" done' }),
  );
  await waitFor(() =>
    expect(calls.find((c) => c.method === "POST")).toBeDefined(),
  );
  expect(calls.find((c) => c.method === "POST")).toEqual({
    method: "POST",
    url: "/api/activities/3/done",
    body: { done: true },
  });
});
