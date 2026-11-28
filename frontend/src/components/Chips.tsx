import { stage as stageInfo, statusLabel } from "../lib/stages";
import { money, moneyShort } from "../lib/format";
import type { ContactStatus, Stage } from "../lib/types";

export function StageChip({ stage }: { stage: Stage }) {
  return (
    <span className={`chip stage-${stage}`}>{stageInfo(stage).label}</span>
  );
}

export function StatusChip({ status }: { status: ContactStatus }) {
  return <span className={`chip status-${status}`}>{statusLabel(status)}</span>;
}

/** Raspberry Deep, for open deals past their close date (R18). */
export function LateChip() {
  return <span className="chip late">Late</span>;
}

export function Money({ value, short }: { value: number; short?: boolean }) {
  return (
    <span className="mono">{short ? moneyShort(value) : money(value)}</span>
  );
}
