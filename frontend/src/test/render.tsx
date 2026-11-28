import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { App } from "../App";
import { ToastProvider } from "../components/Toasts";

/** Render with React Query and a router, as the app does. */
export function renderWithProviders(ui: ReactElement, path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The whole app, with its routes, opened at `path`. */
export function renderApp(path: string) {
  return renderWithProviders(<App />, path);
}

/** An answer with an error status, for a mock route to return. */
export function failure(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type Handler = (url: string, init?: RequestInit) => unknown;

/** Replace `fetch` with JSON answers by method and path, recording every call. */
export function mockApi(routes: Record<string, Handler | unknown>) {
  const calls: { method: string; url: string; body: unknown }[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({
        method,
        url,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      const path = url.replace(/^\/api/, "");
      const key = Object.keys(routes).find((route) => {
        const [m, p] = route.split(" ");
        return m === method && (p === path || path.startsWith(`${p}?`));
      });
      if (!key)
        return new Response(
          JSON.stringify({ detail: `No mock for ${method} ${path}` }),
          { status: 404 },
        );
      const answer = routes[key];
      const data =
        typeof answer === "function" ? (answer as Handler)(url, init) : answer;
      if (data instanceof Response) return data;
      return new Response(JSON.stringify(data ?? {}), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}
