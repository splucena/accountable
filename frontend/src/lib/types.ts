// Types matching the backend's JSON responses.

export type Stage =
  "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "system";
export type FollowUpState = "overdue" | "today" | "upcoming" | "later" | "done";
export type SortOrder = "asc" | "desc";

export interface Ref {
  id: number;
  name: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  sort: string;
  order: SortOrder;
}

export interface ListQuery {
  q: string;
  sort: string;
  order: SortOrder;
  page: number;
}

/** Who added a record and who last changed it, as emails; null for sample data (R56). */
export interface Authored {
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface OrganizationRow extends Authored {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes?: string | null;
  contacts_count?: number;
  deals_count?: number;
}

export interface ContactRow extends Authored {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: ContactStatus;
  organization: Ref | null;
}

export interface Deal extends Authored {
  id: number;
  name: string;
  organization: Ref | null;
  contact: Ref | null;
  contact_initials: string | null;
  stage: Stage;
  value: number;
  probability: number;
  expected: number;
  close_date: string;
  is_late: boolean;
  furthest_stage: Stage;
  lost_from_stage: Stage | null;
  closed_at: string | null;
  position: number;
}

export interface Activity extends Authored {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  contact: Ref | null;
  deal: Ref | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
  follow_up_state: FollowUpState | null;
  editable: boolean;
}

export interface Organization extends OrganizationRow {
  notes: string | null;
  contacts: ContactRow[];
  deals: Deal[];
}

export interface Contact extends ContactRow {
  deals: Deal[];
  timeline: Activity[];
}

export interface DealDetail extends Deal {
  timeline: Activity[];
}

export interface DeleteImpact {
  name: string;
  contacts?: number;
  deals?: number;
  activities_deleted?: number;
  activities_kept?: number;
}

export interface PipelineColumn {
  stage: Stage;
  label: string;
  count: number;
  value: number;
  expected: number;
  cards: Deal[];
  has_more: boolean;
}

export interface Pipeline {
  columns: PipelineColumn[];
  open: { count: number; value: number; expected: number; late_count: number };
}

export interface Dashboard {
  today: string;
  figures: {
    open_value: number;
    open_expected: number;
    open_count: number;
    late_count: number;
    won_this_month: number;
    won_last_month: number;
    deals_won_this_month: number;
    deals_won_last_month: number;
  };
  months: { month: string; revenue: number; deals: number }[];
  pipeline: {
    stage: Stage;
    count: number;
    value: number;
    expected: number;
    probability: number;
  }[];
  funnel: { stage: Stage; value: number }[];
  lost: { stage: Stage; value: number; count: number }[];
  recent: Activity[];
  follow_ups: { overdue: Activity[]; today: Activity[]; upcoming: Activity[] };
}

export interface LookupItem {
  id: number;
  name: string;
  detail: string | null;
}

export interface SearchResults {
  organizations: { id: number; name: string }[];
  contacts: { id: number; name: string; organization_name: string | null }[];
  deals: { id: number; name: string; organization_name: string | null }[];
}
