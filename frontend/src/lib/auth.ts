// Signing in and keeping the session (R50 to R52, R57). Everything that talks to
// Supabase is in here, behind `AuthClient`, so tests and test mode swap it for a
// client that never leaves the machine.

import { GoTrueClient, isAuthRetryableFetchError } from "@supabase/auth-js";

export interface Session {
  email: string;
  accessToken: string;
}

export const WRONG_CREDENTIALS =
  "The email or password is wrong. Check them and try again.";
export const CANT_REACH =
  "Can't reach the sign-in service. Check your internet connection and try again.";

/** A sign-in that failed, with the message the person sees (R52). */
export class SignInError extends Error {
  kind: "credentials" | "network";

  constructor(kind: "credentials" | "network") {
    super(kind === "credentials" ? WRONG_CREDENTIALS : CANT_REACH);
    this.name = "SignInError";
    this.kind = kind;
  }
}

export interface AuthClient {
  signIn(email: string, password: string): Promise<Session>;
  signOut(): Promise<void>;
  getSession(): Promise<Session | null>;
  /** Calls back when the session starts, is renewed or ends. Returns a way to stop. */
  onChange(callback: (session: Session | null) => void): () => void;
}

interface SupabaseSession {
  access_token: string;
  user: { email?: string };
}

function toSession(
  session: SupabaseSession | null | undefined,
): Session | null {
  if (!session?.user.email) return null;
  return { email: session.user.email, accessToken: session.access_token };
}

/** Supabase Auth with the publishable key. The session lives in localStorage and is renewed before it ends (R51). */
export function createSupabaseClient(url: string, key: string): AuthClient {
  const gotrue = new GoTrueClient({
    url: `${url.replace(/\/$/, "")}/auth/v1`,
    headers: { apikey: key },
    storageKey: "accountable-session",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  });
  return {
    async signIn(email, password) {
      let result;
      try {
        result = await gotrue.signInWithPassword({ email, password });
      } catch {
        throw new SignInError("network");
      }
      if (result.error) {
        const unreachable =
          isAuthRetryableFetchError(result.error) || !result.error.status;
        throw new SignInError(unreachable ? "network" : "credentials");
      }
      const session = toSession(result.data.session);
      if (!session) throw new SignInError("credentials");
      return session;
    },
    async signOut() {
      await gotrue.signOut();
    },
    async getSession() {
      const { data } = await gotrue.getSession();
      return toSession(data.session);
    },
    onChange(callback) {
      const { data } = gotrue.onAuthStateChange((_event, session) => {
        callback(toSession(session));
      });
      return () => data.subscription.unsubscribe();
    },
  };
}

export const TEST_SESSION_KEY = "accountable-test-session";

/** Test mode: the same screen, but the email and password go to `/api/test/sign-in` (R57). */
export function createTestClient(): AuthClient {
  const listeners = new Set<(session: Session | null) => void>();
  const read = (): Session | null => {
    try {
      return JSON.parse(localStorage.getItem(TEST_SESSION_KEY) ?? "null");
    } catch {
      return null;
    }
  };
  const write = (session: Session | null) => {
    if (session)
      localStorage.setItem(TEST_SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(TEST_SESSION_KEY);
    listeners.forEach((listener) => listener(session));
  };
  return {
    async signIn(email, password) {
      let response: Response;
      try {
        response = await fetch("/api/test/sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new SignInError("network");
      }
      if (!response.ok) throw new SignInError("credentials");
      const data = (await response.json()) as {
        access_token: string;
        email: string;
      };
      const session = { email: data.email, accessToken: data.access_token };
      write(session);
      return session;
    },
    async signOut() {
      write(null);
    },
    async getSession() {
      return read();
    },
    onChange(callback) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
  };
}

let shared: AuthClient | undefined;

/** Test mode or Supabase, by the build-time settings. One client per page, so tabs and renders share a session. */
export function createAuthClient(): AuthClient {
  shared ??= __TEST_MODE__
    ? createTestClient()
    : createSupabaseClient(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__);
  return shared;
}
