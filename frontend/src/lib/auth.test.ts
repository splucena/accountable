import { afterEach, beforeEach, expect, test, vi } from "vitest";

// `auth-js` is the only thing that talks to Supabase, so it's replaced whole.
const gotrue = vi.hoisted(() => ({
  options: undefined as unknown,
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
}));

vi.mock("@supabase/auth-js", () => ({
  GoTrueClient: class {
    constructor(options: unknown) {
      gotrue.options = options;
    }
    signInWithPassword = gotrue.signInWithPassword;
    signOut = gotrue.signOut;
    getSession = gotrue.getSession;
    onAuthStateChange = gotrue.onAuthStateChange;
  },
  isAuthRetryableFetchError: (error: { retryable?: boolean }) =>
    Boolean(error.retryable),
}));

import {
  CANT_REACH,
  SignInError,
  TEST_SESSION_KEY,
  WRONG_CREDENTIALS,
  createSupabaseClient,
  createTestClient,
} from "./auth";

const supabaseSession = {
  access_token: "jwt-1",
  user: { email: "jane@company.com" },
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

test("the Supabase client uses the publishable key and keeps and renews the session", () => {
  createSupabaseClient("https://abc.supabase.co/", "sb_publishable_x");
  expect(gotrue.options).toMatchObject({
    url: "https://abc.supabase.co/auth/v1",
    headers: { apikey: "sb_publishable_x" },
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  });
});

test("signing in gives the email and the token", async () => {
  gotrue.signInWithPassword.mockResolvedValue({
    data: { session: supabaseSession },
    error: null,
  });
  const client = createSupabaseClient("https://abc.supabase.co", "key");
  await expect(client.signIn("jane@company.com", "pw")).resolves.toEqual({
    email: "jane@company.com",
    accessToken: "jwt-1",
  });
  expect(gotrue.signInWithPassword).toHaveBeenCalledWith({
    email: "jane@company.com",
    password: "pw",
  });
});

test("a wrong password shows the wrong-password message", async () => {
  gotrue.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: { status: 400, message: "Invalid login credentials" },
  });
  const client = createSupabaseClient("https://abc.supabase.co", "key");
  const error = await client.signIn("a@b.co", "bad").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(SignInError);
  expect((error as Error).message).toBe(WRONG_CREDENTIALS);
});

test.each([
  ["a retryable fetch error", { retryable: true, status: 0 }],
  ["an error with no status", { message: "Failed to fetch" }],
])("%s shows the can't-reach message", async (_name, authError) => {
  gotrue.signInWithPassword.mockResolvedValue({
    data: { session: null },
    error: authError,
  });
  const client = createSupabaseClient("https://abc.supabase.co", "key");
  await expect(client.signIn("a@b.co", "pw")).rejects.toThrow(CANT_REACH);
});

test("no connection at all shows the can't-reach message", async () => {
  gotrue.signInWithPassword.mockRejectedValue(new TypeError("Failed to fetch"));
  const client = createSupabaseClient("https://abc.supabase.co", "key");
  await expect(client.signIn("a@b.co", "pw")).rejects.toThrow(CANT_REACH);
});

test("the session is read back, renewed and ended through auth-js", async () => {
  const client = createSupabaseClient("https://abc.supabase.co", "key");
  gotrue.getSession.mockResolvedValue({ data: { session: supabaseSession } });
  await expect(client.getSession()).resolves.toEqual({
    email: "jane@company.com",
    accessToken: "jwt-1",
  });
  gotrue.getSession.mockResolvedValue({ data: { session: null } });
  await expect(client.getSession()).resolves.toBeNull();

  const unsubscribe = vi.fn();
  gotrue.onAuthStateChange.mockImplementation(
    (listener: (event: string, session: unknown) => void) => {
      listener("TOKEN_REFRESHED", {
        ...supabaseSession,
        access_token: "jwt-2",
      });
      listener("SIGNED_OUT", null);
      return { data: { subscription: { unsubscribe } } };
    },
  );
  const seen: unknown[] = [];
  const stop = client.onChange((session) => seen.push(session));
  expect(seen).toEqual([
    { email: "jane@company.com", accessToken: "jwt-2" },
    null,
  ]);
  stop();
  expect(unsubscribe).toHaveBeenCalled();

  await client.signOut();
  expect(gotrue.signOut).toHaveBeenCalled();
});

test("the test client signs in through /api/test/sign-in and keeps its own session", async () => {
  const fetchMock = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          access_token: "test:jane@company.com",
          email: "jane@company.com",
        }),
        { status: 200 },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);
  const client = createTestClient();
  const seen: unknown[] = [];
  client.onChange((session) => seen.push(session));

  const session = await client.signIn("jane@company.com", "test-password");

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/test/sign-in",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        email: "jane@company.com",
        password: "test-password",
      }),
    }),
  );
  expect(session).toEqual({
    email: "jane@company.com",
    accessToken: "test:jane@company.com",
  });
  expect(localStorage.getItem(TEST_SESSION_KEY)).toContain("test:jane");
  await expect(createTestClient().getSession()).resolves.toEqual(session);

  await client.signOut();
  await expect(client.getSession()).resolves.toBeNull();
  expect(seen).toEqual([session, null]);
});

test("the test client's wrong password and missing server give the two messages", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 401 })),
  );
  await expect(createTestClient().signIn("a@b.co", "no")).rejects.toThrow(
    WRONG_CREDENTIALS,
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  await expect(createTestClient().signIn("a@b.co", "no")).rejects.toThrow(
    CANT_REACH,
  );
});

test("a damaged stored test session is ignored", async () => {
  localStorage.setItem(TEST_SESSION_KEY, "{not json");
  await expect(createTestClient().getSession()).resolves.toBeNull();
});
