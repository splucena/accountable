import { addedLine, changedLine, wasChanged } from "../lib/format";
import type { Authored } from "../lib/types";
import "./Attribution.css";

/** The muted line under a record's key details: who added it, and who last changed it (R56). */
export function Attribution({ record }: { record: Authored }) {
  return (
    <p className="attribution">
      <span>{addedLine(record)}</span>
      {wasChanged(record) ? <span>{changedLine(record)}</span> : null}
    </p>
  );
}
