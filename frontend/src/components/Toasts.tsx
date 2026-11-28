import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface Toast {
  id: number;
  text: string;
  kind: "info" | "error";
}

interface ToastApi {
  notify: (text: string) => void;
  fail: (text: string) => void;
}

const ToastContext = createContext<ToastApi>({
  notify: () => {},
  fail: () => {},
});

/** Short messages that say what happened, such as a save that failed on the board (R35). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const push = useCallback((text: string, kind: Toast["kind"]) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { id, text, kind }]);
    window.setTimeout(
      () => setToasts((list) => list.filter((t) => t.id !== id)),
      5000,
    );
  }, []);

  const value = useMemo(
    () => ({
      notify: (text: string) => push(text, "info"),
      fail: (text: string) => push(text, "error"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="toasts"
        role="status"
        aria-live="polite"
        aria-label="Messages"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast ${t.kind === "error" ? "error" : ""}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
