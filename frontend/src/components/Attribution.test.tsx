import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Attribution } from "./Attribution";
import { Timeline } from "./Timeline";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "./Toasts";
import { authored, activity } from "../test/fixtures";
import { addedLine, byWho, changedLine, wasChanged } from "../lib/format";

test("a record nobody has changed says only who added it", () => {
  render(<Attribution record={authored} />);
  expect(
    screen.getByText("Added by jane@company.com on 12 Nov 2026"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
});

test("once changed it also says who last changed it, and when", () => {
  render(
    <Attribution
      record={{
        ...authored,
        updated_at: "2026-11-20T16:05:00",
        updated_by: "sam@company.com",
      }}
    />,
  );
  expect(
    screen.getByText("Added by jane@company.com on 12 Nov 2026"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Last changed by sam@company.com on 20 Nov 2026"),
  ).toBeInTheDocument();
});

test("sample data has no person and says so in place of an email", () => {
  const sample = {
    created_at: "2025-12-01T09:00:00",
    updated_at: "2025-12-20T09:00:00",
    created_by: null,
    updated_by: null,
  };
  expect(addedLine(sample)).toBe("Added by Sample data on 1 Dec 2025");
  expect(wasChanged(sample)).toBe(true);
  expect(changedLine(sample)).toBe(
    "Last changed by Sample data on 20 Dec 2025",
  );
  expect(byWho(sample)).toBe("Sample data");
});

test("each timeline entry shows who added it", () => {
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <Timeline
            hide="contact"
            empty="Nothing yet"
            items={[
              activity({ id: 1, description: "Talked pricing" }),
              activity({
                id: 2,
                description: "Moved from New to Qualified",
                type: "system",
                editable: false,
                created_by: null,
                updated_by: null,
              }),
            ]}
          />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByText("by jane@company.com")).toBeInTheDocument();
  expect(screen.getByText("by Sample data")).toBeInTheDocument();
});
