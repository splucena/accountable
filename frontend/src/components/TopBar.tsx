import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { GlobalSearch } from "./GlobalSearch";
import { UserMenu } from "./UserMenu";
import "./TopBar.css";

interface Slots {
  title: HTMLElement | null;
  actions: HTMLElement | null;
}

const SlotsContext = createContext<Slots | null>(null);

/** Where a page puts its title and main action: the top bar's slots, or null with no bar. */
export function useTopBarSlots(): Slots | null {
  return useContext(SlotsContext);
}

/**
 * The bar across the top of every screen (R58; look-and-feel.md, Shell): the page's title,
 * the search box, the page's main action, then the user's menu. A page puts its own title
 * and action into the slots with `PageHeader`; record pages have neither.
 */
export function TopBarLayout({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const slots = useMemo(() => ({ title, actions }), [title, actions]);
  return (
    <SlotsContext.Provider value={slots}>
      <header className="top-bar">
        <div className="top-title" ref={setTitle} />
        <GlobalSearch />
        <div className="top-actions" ref={setActions} />
        <div className="top-menu">
          <UserMenu />
        </div>
      </header>
      {children}
    </SlotsContext.Provider>
  );
}
