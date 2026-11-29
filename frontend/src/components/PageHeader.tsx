import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTopBarSlots } from "./TopBar";

interface Props {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

/**
 * A page's title and main action. They go into the top bar's slots; the subtitle stays in
 * the page. With no bar (a page shown on its own) all of it is shown in place.
 */
export function PageHeader({ title, subtitle, actions }: Props) {
  const slots = useTopBarSlots();
  const sub = subtitle ? <p className="page-sub">{subtitle}</p> : null;

  if (!slots) {
    return (
      <>
        <div className="page-head">
          <h1>{title}</h1>
          {actions ? <div className="actions">{actions}</div> : null}
        </div>
        {sub}
      </>
    );
  }
  return (
    <>
      {slots.title ? createPortal(<h1>{title}</h1>, slots.title) : null}
      {slots.actions && actions ? createPortal(actions, slots.actions) : null}
      {sub}
    </>
  );
}
