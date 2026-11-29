import { vi } from "vitest";
import type { AuthClient, Session } from "../lib/auth";

export const TESTER: Session = {
  email: "tester@example.com",
  accessToken: "test-token",
};

export interface FakeAuth extends AuthClient {
  signIn: ReturnType<typeof vi.fn<AuthClient["signIn"]>>;
  signOut: ReturnType<typeof vi.fn<AuthClient["signOut"]>>;
  /** Pretend Supabase renewed the session, or ended it (`null`). */
  emit: (session: Session | null) => void;
}

/** An `AuthClient` that never leaves the machine. Signed in as the tester unless told otherwise. */
export function fakeAuth(start: Session | null = TESTER): FakeAuth {
  let current = start;
  const listeners = new Set<(session: Session | null) => void>();
  const emit = (session: Session | null) => {
    current = session;
    listeners.forEach((listener) => listener(session));
  };
  return {
    signIn: vi.fn<AuthClient["signIn"]>(async () => {
      emit(TESTER);
      return TESTER;
    }),
    signOut: vi.fn<AuthClient["signOut"]>(async () => emit(null)),
    getSession: async () => current,
    onChange: (callback) => {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    emit,
  };
}
