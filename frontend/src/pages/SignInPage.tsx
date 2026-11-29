import { useEffect, useRef, useState, type FormEvent } from "react";
import { Field, describe } from "../components/Field";
import { SignInError } from "../lib/auth";
import { useAuth } from "../lib/AuthProvider";
import "./SignInPage.css";

const GENERIC = "Something went wrong. Try again.";

/** The one screen signed-out people see (R50, R52). Nothing else of the app is shown. */
export function SignInPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => first.current?.focus(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = {
      email: email.trim() ? undefined : "Enter your email.",
      password: password ? undefined : "Enter your password.",
    };
    setErrors(found);
    setFailure("");
    if (found.email || found.password) return;
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setFailure(error instanceof SignInError ? error.message : GENERIC);
      setBusy(false);
    }
  }

  return (
    <main className="sign-in">
      <form className="sign-in-panel" onSubmit={submit} noValidate>
        <div className="sign-in-mark" aria-hidden>
          A
        </div>
        <h1>Sign in to Accountable</h1>
        <Field id="sign-in-email" label="Email" error={errors.email}>
          <input
            ref={first}
            className="input"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            {...describe("sign-in-email", errors.email)}
          />
        </Field>
        <Field id="sign-in-password" label="Password" error={errors.password}>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            {...describe("sign-in-password", errors.password)}
          />
        </Field>
        <button
          className="btn primary sign-in-button"
          type="submit"
          disabled={busy}
        >
          {busy ? "Signing in" : "Sign in"}
        </button>
        {failure ? (
          <p className="sign-in-failure" role="alert">
            {failure}
          </p>
        ) : null}
      </form>
    </main>
  );
}
