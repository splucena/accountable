// Sample records shaped like the API's answers. Each builder takes the fields a test cares about.
import type {
  Activity,
  Contact,
  ContactRow,
  Dashboard,
  Deal,
  DealDetail,
  Organization,
  OrganizationRow,
  Page,
  Pipeline,
  Stage,
} from "../lib/types";
import { STAGES, isOpen } from "../lib/stages";

export const halvorsen = { id: 3, name: "Halvorsen Logistics" };

/** Added by one person on 12 Nov and never changed since. */
export const authored = {
  created_at: "2026-11-12T09:30:00",
  updated_at: "2026-11-12T09:30:00",
  created_by: "jane@company.com",
  updated_by: "jane@company.com",
};
export const priya = { id: 7, name: "Priya Raman" };

export function organizationRow(
  fields: Partial<OrganizationRow> = {},
): OrganizationRow {
  return {
    ...halvorsen,
    website: "halvorsen.example",
    industry: "Logistics",
    ...authored,
    contacts_count: 2,
    deals_count: 1,
    ...fields,
  };
}

export function contactRow(fields: Partial<ContactRow> = {}): ContactRow {
  return {
    ...priya,
    email: "priya@halvorsen.example",
    phone: "(555) 555-0142",
    job_title: "Operations Director",
    status: "qualified",
    organization: halvorsen,
    ...authored,
    ...fields,
  };
}

export function deal(fields: Partial<Deal> = {}): Deal {
  return {
    id: 12,
    name: "Route planning licences",
    organization: halvorsen,
    contact: priya,
    contact_initials: "PR",
    stage: "proposal",
    value: 39500,
    probability: 50,
    expected: 19750,
    close_date: "2026-12-15",
    is_late: false,
    furthest_stage: "proposal",
    lost_from_stage: null,
    closed_at: null,
    position: 1000,
    ...authored,
    ...fields,
  };
}

export function activity(fields: Partial<Activity> = {}): Activity {
  return {
    id: 40,
    type: "call",
    description: "Talked through pricing",
    occurred_at: "2026-11-20T10:30:00",
    contact: priya,
    deal: { id: 12, name: "Route planning licences" },
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    editable: true,
    ...authored,
    ...fields,
  };
}

export function organization(fields: Partial<Organization> = {}): Organization {
  return {
    ...organizationRow(),
    notes: "Prefers quarterly invoices",
    contacts: [contactRow()],
    deals: [deal()],
    ...fields,
  };
}

export function contact(fields: Partial<Contact> = {}): Contact {
  return {
    ...contactRow(),
    deals: [deal()],
    timeline: [activity()],
    ...fields,
  };
}

export function dealDetail(fields: Partial<DealDetail> = {}): DealDetail {
  return { ...deal(), timeline: [activity()], ...fields };
}

export function page<T>(items: T[], fields: Partial<Page<T>> = {}): Page<T> {
  return {
    items,
    total: items.length,
    page: 1,
    page_size: 25,
    sort: "name",
    order: "asc",
    ...fields,
  };
}

/** A board with the given cards, each in its own stage's column. */
export function pipeline(cards: Deal[]): Pipeline {
  const columns = STAGES.map((s) => {
    const inStage = cards.filter((c) => c.stage === s.key);
    return {
      stage: s.key as Stage,
      label: s.label,
      count: inStage.length,
      value: inStage.reduce((sum, c) => sum + c.value, 0),
      expected: inStage.reduce((sum, c) => sum + c.expected, 0),
      cards: inStage,
      has_more: false,
    };
  });
  const open = cards.filter((c) => isOpen(c.stage));
  return {
    columns,
    open: {
      count: open.length,
      value: open.reduce((sum, c) => sum + c.value, 0),
      expected: open.reduce((sum, c) => sum + c.expected, 0),
      late_count: open.filter((c) => c.is_late).length,
    },
  };
}

export function dashboard(fields: Partial<Dashboard> = {}): Dashboard {
  return {
    today: "2026-11-28",
    figures: {
      open_value: 120000,
      open_expected: 54000,
      open_count: 6,
      late_count: 2,
      won_this_month: 30000,
      won_last_month: 20000,
      deals_won_this_month: 3,
      deals_won_last_month: 2,
    },
    months: [
      { month: "2026-10", revenue: 20000, deals: 2 },
      { month: "2026-11", revenue: 30000, deals: 3 },
    ],
    pipeline: STAGES.filter((s) => s.open).map((s) => ({
      stage: s.key,
      count: 1,
      value: 30000,
      expected: (30000 * s.probability) / 100,
      probability: s.probability,
    })),
    funnel: STAGES.filter((s) => s.key !== "lost").map((s, index) => ({
      stage: s.key,
      value: 100000 - index * 15000,
    })),
    lost: [
      { stage: "proposal", value: 12000, count: 1 },
      { stage: "negotiation", value: 8000, count: 1 },
    ],
    recent: [
      activity(),
      activity({
        id: 41,
        type: "system",
        description: "Moved from Qualified to Proposal",
        contact: null,
        editable: false,
      }),
    ],
    follow_ups: {
      overdue: [
        activity({
          id: 42,
          description: "Send revised quote",
          follow_up_date: "2026-11-25",
          follow_up_state: "overdue",
        }),
      ],
      today: [],
      upcoming: [],
    },
    ...fields,
  };
}
