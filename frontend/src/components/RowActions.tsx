import { Link } from "react-router-dom";
import { Pencil, Trash2 } from "lucide-react";

/** Edit and Delete on a table row (R11). Clicks here don't open the record. */
export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <span className="row-actions" onClick={(event) => event.stopPropagation()}>
      <button type="button" className="btn icon" aria-label={`Edit ${name}`} onClick={onEdit}>
        <Pencil size={15} aria-hidden />
      </button>
      <button type="button" className="btn icon danger-hover" aria-label={`Delete ${name}`} onClick={onDelete}>
        <Trash2 size={15} aria-hidden />
      </button>
    </span>
  );
}

/** The record's name as a link, so keyboard users can open it too. */
export function NameLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="record-link" style={{ color: "inherit" }} onClick={(event) => event.stopPropagation()}>
      {children}
    </Link>
  );
}
