import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Pencil, Trash2 } from "lucide-react";
import { Attribution } from "./Attribution";
import type { Authored } from "../lib/types";

interface HeaderProps {
  back: { to: string; label: string };
  title: ReactNode;
  badges?: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
  noun: string;
  /** The record, for the line saying who added it and who last changed it (R56). */
  record: Authored;
  children?: ReactNode;
}

/** The record page's header panel: name, key details, Edit and Delete. */
export function RecordHeader({
  back,
  title,
  badges,
  onEdit,
  onDelete,
  noun,
  record,
  children,
}: HeaderProps) {
  return (
    <>
      <Link to={back.to} className="crumb">
        <ChevronLeft size={14} aria-hidden /> {back.label}
      </Link>
      <section className="panel">
        <div className="record-head">
          <div style={{ minWidth: 0 }}>
            <h1>
              {title}
              {badges}
            </h1>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn secondary" onClick={onEdit}>
              <Pencil size={15} aria-hidden /> Edit {noun}
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={onDelete}
              aria-label={`Delete ${noun}`}
            >
              <Trash2 size={15} aria-hidden /> Delete
            </button>
          </div>
        </div>
        {children}
        <Attribution record={record} />
      </section>
    </>
  );
}

export function Fact({
  label,
  children,
  mono,
  late,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
  late?: boolean;
}) {
  return (
    <div className="fact">
      <div className="l">{label}</div>
      <div className={`v${mono ? " mono" : ""}${late ? " late" : ""}`}>
        {children}
      </div>
    </div>
  );
}

export function PageState({
  loading,
  error,
}: {
  loading: boolean;
  error: unknown;
}) {
  if (loading) return <p className="muted">Loading…</p>;
  if (error)
    return (
      <section className="panel">
        <h2>That record isn't here</h2>
        <p className="note">
          It may have been deleted. Go back to the list to find another.
        </p>
      </section>
    );
  return null;
}
