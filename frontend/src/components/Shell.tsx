import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { IconRail } from "./IconRail";
import { TopBarLayout } from "./TopBar";

const TITLES: [RegExp, string][] = [
  [/^\/$/, "Dashboard"],
  [/^\/pipeline/, "Pipeline"],
  [/^\/deals/, "Deals"],
  [/^\/contacts/, "Contacts"],
  [/^\/organizations/, "Organizations"],
];

/** The layout of mockup B: a slim Midnight icon rail and the page beside it. */
export function Shell() {
  const { pathname } = useLocation();
  useEffect(() => {
    const title = TITLES.find(([pattern]) => pattern.test(pathname))?.[1];
    document.title = title ? `${title} · Accountable` : "Accountable";
  }, [pathname]);

  return (
    <div className="app">
      <IconRail />
      <main className="main">
        <TopBarLayout>
          <Outlet />
        </TopBarLayout>
      </main>
    </div>
  );
}
