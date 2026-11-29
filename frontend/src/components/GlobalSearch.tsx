import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Handshake,
  Search,
  User,
  type LucideIcon,
} from "lucide-react";
import { useSearch } from "../hooks/search";
import "./GlobalSearch.css";

interface Row {
  key: string;
  path: string;
  name: string;
  detail: string | null;
  group: "organizations" | "contacts" | "deals";
}

const GROUPS: { key: Row["group"]; label: string; icon: LucideIcon }[] = [
  { key: "organizations", label: "Organizations", icon: Building2 },
  { key: "contacts", label: "Contacts", icon: User },
  { key: "deals", label: "Deals", icon: Handshake },
];

/** The name with the typed text in semibold, wherever it appears (R60). */
function Highlighted({ name, text }: { name: string; text: string }) {
  const at = text ? name.toLowerCase().indexOf(text.toLowerCase()) : -1;
  if (at < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, at)}
      <strong>{name.slice(at, at + text.length)}</strong>
      {name.slice(at + text.length)}
    </>
  );
}

/**
 * One box that finds any organization, contact or deal by part of its name (R58 to R61).
 * An ARIA combobox: focus stays in the text box while Down and Up move through the results.
 */
export function GlobalSearch({ delay = 250 }: { delay?: number }) {
  const navigate = useNavigate();
  const id = useId();
  const [text, setText] = useState("");
  const [settled, setSettled] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  // A short pause after typing, then one request.
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(text.trim()), delay);
    return () => window.clearTimeout(timer);
  }, [text, delay]);

  const results = useSearch(settled);
  const data = settled ? results.data : undefined;
  const rows: Row[] = data
    ? GROUPS.flatMap(({ key }) =>
        data[key].map((item) => ({
          key: `${key}-${item.id}`,
          path: `/${key}/${item.id}`,
          name: item.name,
          detail: "organization_name" in item ? item.organization_name : null,
          group: key,
        })),
      )
    : [];
  const showing =
    open && settled !== "" && settled === text.trim() && data !== undefined;

  // Close when focus or a click goes anywhere outside the box.
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  function choose(row: Row) {
    setOpen(false);
    setText("");
    setSettled("");
    setActive(-1);
    navigate(row.path);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!showing) {
        setOpen(true);
        return;
      }
      const last = rows.length - 1;
      setActive((now) =>
        event.key === "ArrowDown"
          ? Math.min(now + 1, last)
          : Math.max(now - 1, 0),
      );
    } else if (event.key === "Enter" && showing && rows[active]) {
      event.preventDefault();
      choose(rows[active]);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  const listId = `${id}-results`;
  const optionId = (row: Row) => `${id}-${row.key}`;

  return (
    <div className="global-search" ref={box} role="search">
      <Search size={16} aria-hidden className="global-search-icon" />
      <input
        type="text"
        role="combobox"
        aria-label="Search by name"
        aria-expanded={showing && rows.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showing && rows[active] ? optionId(rows[active]) : undefined
        }
        autoComplete="off"
        placeholder="Search by name"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(event.target.value.trim() !== "");
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      {showing ? (
        <div className="global-search-panel">
          {rows.length === 0 ? (
            <p className="global-search-empty" role="status">
              No match for ‘{settled}’.
            </p>
          ) : null}
          <div
            id={listId}
            role="listbox"
            aria-label="Search results"
            hidden={rows.length === 0}
          >
            {GROUPS.map(({ key, label, icon: Icon }) => {
              const inGroup = rows.filter((row) => row.group === key);
              if (inGroup.length === 0) return null;
              return (
                <div key={key} role="group" aria-labelledby={`${id}-${key}`}>
                  <div className="global-search-heading" id={`${id}-${key}`}>
                    {label}
                  </div>
                  {inGroup.map((row) => (
                    <div
                      key={row.key}
                      id={optionId(row)}
                      role="option"
                      aria-selected={rows[active]?.key === row.key}
                      className={`global-search-row${rows[active]?.key === row.key ? " active" : ""}`}
                      // Focus stays in the text box; the row is focusable only so that
                      // it counts as an interactive option.
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(row)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") choose(row);
                      }}
                      onMouseMove={() => setActive(rows.indexOf(row))}
                    >
                      <Icon size={16} aria-hidden />
                      <span className="global-search-name">
                        <Highlighted name={row.name} text={settled} />
                      </span>
                      {row.detail ? (
                        <span className="global-search-detail">
                          {row.detail}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
