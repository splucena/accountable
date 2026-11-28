import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Search, X } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  delay?: number;
}

/** Filters as you type, after a short pause (R8). */
export function SearchBox({
  value,
  onChange,
  label,
  placeholder,
  delay = 250,
}: Props) {
  const [text, setText] = useState(value);
  const emitted = useRef(value);
  function emit(next: string) {
    emitted.current = next;
    onChange(next);
  }
  const emitAfterPause = useEffectEvent(emit);

  // Take the value from outside only when someone else changed it (such as "Clear search"),
  // never when it's our own earlier search catching up while the user keeps typing.
  useEffect(() => {
    if (value !== emitted.current) {
      emitted.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text === emitted.current) return;
    const timer = window.setTimeout(() => emitAfterPause(text), delay);
    return () => window.clearTimeout(timer);
  }, [text, delay]);

  return (
    <div className="search">
      <Search size={16} aria-hidden />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") emit(text);
        }}
      />
      {text ? (
        <button
          type="button"
          className="btn icon"
          aria-label="Clear search"
          onClick={() => {
            setText("");
            emit("");
          }}
        >
          <X size={14} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
