import { expect, test } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { useAuth } from "./AuthProvider";
import {
  failure,
  mockApi,
  renderApp,
  renderWithProviders,
} from "../test/render";
import { fakeAuth, TESTER } from "../test/auth";
import { page } from "../test/fixtures";

const ADDRESSES = [
  "/",
  "/pipeline",
  "/deals",
  "/deals/12",
  "/contacts",
  "/nowhere",
];

test.each(ADDRESSES)(
  "signed out, %s shows the sign-in screen and nothing else",
  async (path) => {
    mockApi({});
    renderApp(path, { auth: fakeAuth(null) });
    expect(
      await screen.findByRole("heading", { name: "Sign in to Accountable" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  },
);

test("nothing is shown until the browser says whether it holds a session", () => {
  mockApi({});
  const waiting = {
    ...fakeAuth(null),
    getSession: () => new Promise<null>(() => {}),
  };
  renderApp("/", { auth: waiting });
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
});

test("signing in shows the address that was opened", async () => {
  mockApi({ "GET /organizations": page([]) });
  const auth = fakeAuth(null);
  renderApp("/organizations", { auth });
  await userEvent.type(
    await screen.findByRole("textbox", { name: "Email" }),
    "jane@company.com",
  );
  await userEvent.type(screen.getByLabelText("Password"), "pw{Enter}");
  expect(
    await screen.findByRole("heading", { name: "Organizations" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Sign in to Accountable" }),
  ).not.toBeInTheDocument();
  expect(auth.signIn).toHaveBeenCalledWith("jane@company.com", "pw");
});

test("every API call carries the token, and a 401 ends the session", async () => {
  const calls = mockApi({
    "GET /thing": failure(401, { error: "Sign in to continue." }),
  });
  const auth = fakeAuth();
  renderApp("/", { auth });
  await screen.findByRole("navigation", { name: "Main" });

  await expect(api.get("/thing")).rejects.toThrow("Sign in to continue.");

  expect(auth.signOut).toHaveBeenCalled();
  expect(
    await screen.findByRole("heading", { name: "Sign in to Accountable" }),
  ).toBeInTheDocument();
  expect(calls.length).toBeGreaterThan(0);
});

test("a session that Supabase ends sends the person to the sign-in screen", async () => {
  mockApi({});
  const auth = fakeAuth();
  renderApp("/pipeline", { auth });
  await screen.findByRole("navigation", { name: "Main" });
  act(() => auth.emit(null));
  expect(
    await screen.findByRole("heading", { name: "Sign in to Accountable" }),
  ).toBeInTheDocument();
});

test("signing out calls the client and clears the cache", async () => {
  mockApi({});
  const auth = fakeAuth();
  let cacheSize = -1;
  function Probe() {
    const queryClient = useQueryClient();
    const { signOut } = useAuth();
    queryClient.setQueryData(["secret"], { name: "Someone's deal" });
    return (
      <button
        onClick={() => {
          void signOut().then(() => {
            cacheSize = queryClient.getQueryCache().getAll().length;
          });
        }}
      >
        Out
      </button>
    );
  }
  renderWithProviders(<Probe />, "/", { auth });
  await userEvent.click(await screen.findByRole("button", { name: "Out" }));
  await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
  await waitFor(() => expect(cacheSize).toBe(0));
});

test("the token goes with every method", async () => {
  const calls: { method: string; auth: string | null }[] = [];
  const fetchMock = async (_url: unknown, init?: RequestInit) => {
    calls.push({
      method: init?.method ?? "GET",
      auth: new Headers(init?.headers).get("Authorization"),
    });
    return new Response("{}", { status: 200 });
  };
  const original = globalThis.fetch;
  globalThis.fetch = fetchMock as typeof fetch;
  try {
    renderApp("/", { auth: fakeAuth() });
    await screen.findByRole("navigation", { name: "Main" });
    calls.length = 0;
    await api.get("/a");
    await api.post("/a", {});
    await api.put("/a", {});
    await api.delete("/a");
  } finally {
    globalThis.fetch = original;
  }
  expect(calls).toEqual(
    ["GET", "POST", "PUT", "DELETE"].map((method) => ({
      method,
      auth: `Bearer ${TESTER.accessToken}`,
    })),
  );
});
