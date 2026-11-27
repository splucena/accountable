// A searchable select for picking another record, so it stays usable with thousands (R25).
import { useEffect, useId, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { api, queryString } from "../lib/api";
import type { LookupItem, Ref } from "../lib/types";

interface Props {
  id: string;
  kind: "organizations" | "contacts";
  value: Ref | null;
  onChange: (value: Ref | null) => void;
  placeholder: string;
  /** Shown as the first option, to clear the choice. */
  noneLabel?: string;
  /** Contacts only: this contact first, then this organization's contacts (Concern 11). */
  firstId?: number | null;
  organizationId?: number | null;
  invalid?: boolean;
  describedBy?: string;
  labelledBy?: string;
}

const NONE = { id: -1, name: "", detail: null } satisfies LookupItem;

export function RecordSelect(props: Props) {
  const { id, kind, value, onChange, placeholder, noneLabel, firstId, organizationId, invalid, describedBy, labelledBy } = props;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(text), 150);
    return () => window.clearTimeout(timer);
  }, [text]);

  const results = useQuery({
    queryKey: ["lookup", kind, q, firstId ?? null, organizationId ?? null],
    queryFn: () =>
      api.get<LookupItem[]>(
        `/lookup/${kind}${queryString({ q, first_id: firstId ?? undefined, organization_id: organizationId ?? undefined })}`,
      ),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const options: LookupItem[] = [...(noneLabel && !q ? [NONE] : []), ...(results.data ?? [])];
  // The list matches what's typed only once the pause is over and the answer is back.
  const settled = text === q && results.isSuccess && !results.isPlaceholderData;
  const [pendingEnter, setPendingEnter] = useState(false);

  useEffect(() => setActive(0), [q, open]);

  function choose(item: LookupItem) {
    onChange(item.id === NONE.id ? null : { id: item.id, name: item.name });
    setOpen(false);
    setText("");
    setPendingEnter(false);
  }

  // Enter pressed while typing picks from the list for what was typed, not the one before it.
  useEffect(() => {
    if (pendingEnter && settled && options[active]) choose(options[active]);
  });

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          id={id}
          className="record-select"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-labelledby={labelledBy ? `${labelledBy} ${id}` : undefined}
        >
          {value ? <span>{value.name}</span> : <span className="placeholder">{placeholder}</span>}
          <ChevronDown size={16} aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover" align="start" sideOffset={4}>
          <input
            className="input"
            autoFocus
            aria-label={`Search ${kind}`}
            aria-controls={listId}
            aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
            placeholder={`Search ${kind}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((i) => Math.min(i + 1, options.length - 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (settled) {
                  if (options[active]) choose(options[active]);
                } else {
                  setQ(text);
                  setPendingEnter(true);
                }
              }
            }}
          />
          <ul className="options" role="listbox" id={listId} aria-label={placeholder}>
            {options.map((item, index) => (
              <li
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(item)}
              >
                <span>{item.id === NONE.id ? noneLabel : item.name}</span>
                {item.detail ? <small>{item.detail}</small> : null}
              </li>
            ))}
            {results.isSuccess && options.length === 0 ? <li className="empty">No matches for “{q}”</li> : null}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
