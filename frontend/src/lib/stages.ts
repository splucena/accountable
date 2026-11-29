// Stage order, labels, colors and default probabilities, matching backend/domain/stages.py.
import type { ContactStatus, Stage } from "./types";

export interface StageInfo {
  key: Stage;
  label: string;
  probability: number;
  /** The bright color, for dots, bars and chart series. */
  color: string;
  /** The fill for anything carrying small text (Decision 5). */
  fill: string;
  /** Text on `fill`. */
  ink: string;
  open: boolean;
}

export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    probability: 10,
    color: "var(--stage-new-color)",
    fill: "var(--stage-new-fill)",
    ink: "var(--stage-new-ink)",
    open: true,
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    color: "var(--stage-qualified-color)",
    fill: "var(--stage-qualified-fill)",
    ink: "var(--stage-qualified-ink)",
    open: true,
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    color: "var(--stage-proposal-color)",
    fill: "var(--stage-proposal-fill)",
    ink: "var(--stage-proposal-ink)",
    open: true,
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    color: "var(--stage-negotiation-color)",
    fill: "var(--stage-negotiation-fill)",
    ink: "var(--stage-negotiation-ink)",
    open: true,
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    color: "var(--stage-won-color)",
    fill: "var(--stage-won-fill)",
    ink: "var(--stage-won-ink)",
    open: false,
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    color: "var(--stage-lost-color)",
    fill: "var(--stage-lost-fill)",
    ink: "var(--stage-lost-ink)",
    open: false,
  },
];

export const OPEN_STAGES = STAGES.filter((s) => s.open);

const BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<
  Stage,
  StageInfo
>;

export function stage(key: Stage): StageInfo {
  return BY_KEY[key];
}

export function defaultProbability(key: Stage): number {
  return BY_KEY[key].probability;
}

export function isOpen(key: Stage): boolean {
  return BY_KEY[key].open;
}

export const STATUSES: { key: ContactStatus; label: string }[] = [
  { key: "lead", label: "Lead" },
  { key: "qualified", label: "Qualified" },
  { key: "customer", label: "Customer" },
];

export function statusLabel(key: ContactStatus): string {
  return STATUSES.find((s) => s.key === key)?.label ?? key;
}
