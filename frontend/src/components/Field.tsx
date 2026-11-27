import type { ReactNode } from "react";

interface Props {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  /** For controls that aren't a native input, such as the record select. */
  asGroup?: boolean;
}

/** A labelled field with its message below it (R23). */
export function Field({ id, label, error, hint, children, asGroup }: Props) {
  return (
    <div className={`field${error ? " invalid" : ""}`}>
      {asGroup ? (
        <span className="label" id={`${id}-label`}>
          {label}
        </span>
      ) : (
        <label htmlFor={id}>{label}</label>
      )}
      {children}
      {hint && !error ? <span className="hint">{hint}</span> : null}
      {error ? (
        <span className="error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/** The aria attributes that tie an input to its message. */
export function describe(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}
