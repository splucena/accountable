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
    color: "#06D6A0",
    fill: "#06D6A0",
    ink: "#073B4C",
    open: true,
  },
  {
    key: "qualified",
    label: "Qualified",
    probability: 25,
    color: "#FFC145",
    fill: "#FFC145",
    ink: "#073B4C",
    open: true,
  },
  {
    key: "proposal",
    label: "Proposal",
    probability: 50,
    color: "#F78C6B",
    fill: "#F78C6B",
    ink: "#073B4C",
    open: true,
  },
  {
    key: "negotiation",
    label: "Negotiation",
    probability: 75,
    color: "#118AB2",
    fill: "#0B6A8A",
    ink: "#FFFFFF",
    open: true,
  },
  {
    key: "won",
    label: "Won",
    probability: 100,
    color: "#073B4C",
    fill: "#073B4C",
    ink: "#CDD8DB",
    open: false,
  },
  {
    key: "lost",
    label: "Lost",
    probability: 0,
    color: "#9FB0B5",
    fill: "#9FB0B5",
    ink: "#073B4C",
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
