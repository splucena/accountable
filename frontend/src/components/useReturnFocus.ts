import { useRef } from "react";

/**
 * Radix returns focus only to its own Trigger. Our dialogs are opened by ordinary
 * buttons (an Add button, a row's Edit), so remember what had focus and go back to it (R24).
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    },
    onCloseAutoFocus: (event: Event) => {
      const target = opener.current;
      opener.current = null;
      if (target && target.isConnected) {
        event.preventDefault();
        target.focus();
      }
    },
  };
}
