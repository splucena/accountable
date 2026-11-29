import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { setCredentials } from "./api";
import type { AuthClient, Session } from "./auth";

interface AuthValue {
  /** `null` once we know nobody is signed in. */
  session: Session | null;
  /** False until the browser has said whether it holds a session. */
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth needs an AuthProvider");
  return value;
}

/** Holds the session, hands the token to the API, and clears everything on sign-out (R51, R54). */
export function AuthProvider({
  client,
  children,
}: {
  client: AuthClient;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const current = useRef<Session | null>(null);

  const change = useCallback(
    (next: Session | null) => {
      current.current = next;
      setSession(next);
      if (!next) queryClient.clear();
    },
    [queryClient],
  );

  useEffect(() => {
    let active = true;
    void client.getSession().then((found) => {
      if (!active) return;
      change(found);
      setReady(true);
    });
    const stop = client.onChange((next) => {
      if (active) change(next);
    });
    return () => {
      active = false;
      stop();
    };
  }, [client, change]);

  const signOut = useCallback(async () => {
    await client.signOut();
    change(null);
  }, [client, change]);

  useEffect(() => {
    // A 401 means the token is no good any more: end the session.
    setCredentials({
      getToken: () => current.current?.accessToken ?? null,
      onUnauthorized: () => {
        if (current.current) void signOut();
      },
    });
  }, [signOut]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      change(await client.signIn(email, password));
    },
    [client, change],
  );

  const value = useMemo(
    () => ({ session, ready, signIn, signOut }),
    [session, ready, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
