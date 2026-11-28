// A searchable select for picking another record, so it stays usable with thousands (R25).
import { useEffect, useId, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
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
  const {
    id,
    kind,
    value,
    onChange,
    placeholder,
    noneLabel,
    firstId,
    organizationId,
    invalid,
    describedBy,
    labelledBy,
  } = props;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  // The highlighted option belongs to the search it was picked in; a new search starts at the top.
  const [highlight, setHighlight] = useState({ q: "", index: 0 });
  const active = highlight.q === q ? highlight.index : 0;
  const listId = useId();
  const queryClient = useQueryClient();

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(text), 150);
    return () => window.clearTimeout(timer);
  }, [text]);

  const lookup = (search: string) => ({
    queryKey: ["lookup", kind, search, firstId ?? null, organizationId ?? null],
    queryFn: () =>
      api.get<LookupItem[]>(
        `/lookup/${kind}${queryString({ q: search, first_id: firstId ?? undefined, organization_id: organizationId ?? undefined })}`,
      ),
  });
  const results = useQuery({
    ...lookup(q),
    enabled: open,
    placeholderData: keepPreviousData,
  });

  const optionsFor = (search: string, items: LookupItem[] = []) => [
    ...(noneLabel && !search ? [NONE] : []),
    ...items,
  ];
  const options = optionsFor(q, results.data);
  // The list matches what's typed only once the pause is over and the answer is back.
  const settled = text === q && results.isSuccess && !results.isPlaceholderData;

  function highlightAt(index: number) {
    setHighlight({
      q,
      index: Math.max(0, Math.min(index, options.length - 1)),
    });
  }

  function openList(next: boolean) {
    setOpen(next);
    setHighlight({ q, index: 0 });
  }

  function choose(item: LookupItem) {
    onChange(item.id === NONE.id ? null : { id: item.id, name: item.name });
    openList(false);
    setText("");
  }

  // Enter pressed while typing picks from the list for what was typed, not the one before it.
  async function chooseFirstFor(typed: string) {
    setQ(typed);
    const items = await queryClient.fetchQuery(lookup(typed));
    const first = optionsFor(typed, items)[0];
    if (first) choose(first);
  }

  return (
    <Popover.Root open={open} onOpenChange={openList}>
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
          {value ? (
            <span>{value.name}</span>
          ) : (
            <span className="placeholder">{placeholder}</span>
          )}
          <ChevronDown size={16} aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover" align="start" sideOffset={4}>
          <input
            className="input"
            aria-label={`Search ${kind}`}
            aria-controls={listId}
            aria-activedescendant={
              options[active] ? `${listId}-${active}` : undefined
            }
            placeholder={`Search ${kind}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                highlightAt(active + 1);
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                highlightAt(active - 1);
              } else if (event.key === "Enter") {
                event.preventDefault();
                if (!settled) void chooseFirstFor(text);
                else if (options[active]) choose(options[active]);
              }
            }}
          />
          <ul
            className="options"
            role="listbox"
            id={listId}
            aria-label={placeholder}
          >
            {options.map((item, index) => (
              // The search box handles the keyboard for the options (ARIA combobox pattern).
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseEnter={() => highlightAt(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(item)}
              >
                <span>{item.id === NONE.id ? noneLabel : item.name}</span>
                {item.detail ? <small>{item.detail}</small> : null}
              </li>
            ))}
            {results.isSuccess && options.length === 0 ? (
              <li className="empty">No matches for “{q}”</li>
            ) : null}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
