import { useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  CheckCircle2,
  Sprout,
} from "lucide-react";
import { db } from "./data";
import { ThemeToggle } from "./theme";
import "./auth.css";

function PasswordField({
  label,
  name,
  current = false,
}: {
  label: string;
  name: string;
  current?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="password-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <input
          id={name}
          name={name}
          type={shown ? "text" : "password"}
          required
          autoComplete={current ? "current-password" : "new-password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={current ? undefined : 6}
        />
        <button
          type="button"
          aria-label={(shown ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

function authMessage(error: { code?: string; message: string }) {
  switch (error.code) {
    case "over_email_send_rate_limit":
      return "The email limit has been reached. Try again later or use your password. If you’re signed in on another device, you can set a password there.";
    case "over_request_rate_limit":
      return "Too many attempts. Wait a little before trying again.";
    case "invalid_credentials":
      return "Check your email and password. If you haven’t set a password yet, use an email link or set one on your signed-in device.";
    case "reauthentication_needed":
    case "session_not_found":
    case "session_expired":
      return "Please sign in again with a fresh email link, then set your password.";
    case "same_password":
      return "This is already your password. You can use it to sign in.";
    default:
      return (
        error.message ||
        "Couldn’t connect. Check your internet connection and try again."
      );
  }
}

export function PasswordSettings({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get("new-password") ?? "");
    if (password !== values.get("confirmation")) {
      setError(
        "The passwords don’t match. Please enter the same password twice.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error } = await db.auth.updateUser({ password });
      if (error) {
        setError(authMessage(error));
        return;
      }
      form.reset();
      setSaved(true);
      setOpen(false);
    } catch {
      setError(
        "Couldn’t confirm the change. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="password-settings">
      {saved && (
        <div role="status" className="auth-feedback">
          <CheckCircle2 size={20} />
          Password saved. Use this email and password on your phone.
        </div>
      )}
      {!open ? (
        <button
          type="button"
          className="primary"
          onClick={() => {
            setSaved(false);
            setOpen(true);
          }}
        >
          <KeyRound size={17} />
          Set or change password
        </button>
      ) : (
        <form onSubmit={save}>
          <input
            name="username"
            type="email"
            autoComplete="username"
            value={email}
            readOnly
            hidden
          />
          <PasswordField label="New password" name="new-password" />
          <p className="password-hint">
            Use at least 6 characters. A few memorable words work well.
          </p>
          <PasswordField label="Confirm password" name="confirmation" />
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <div className="password-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setError("");
                setOpen(false);
              }}
            >
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : "Save password"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function Login({ onDemo }: { onDemo: () => void }) {
  const [email, setEmail] = useState("");
  const [useLink, setUseLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!db || busy) return;
    setBusy(true);
    setSent(false);
    setError("");
    try {
      const address = email.trim();
      const result = useLink
        ? await db.auth.signInWithOtp({
            email: address,
            options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
          })
        : await db.auth.signInWithPassword({
            email: address,
            password: String(
              new FormData(event.currentTarget).get("password") ?? "",
            ),
          });
      if (result.error) setError(authMessage(result.error));
      else if (useLink) setSent(true);
    } catch {
      setError("Couldn’t sign in. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth">
      <ThemeToggle />
      <div className="auth-art">
        <span className="brand">
          penny<span>✳</span>
        </span>
        <h1>
          A little clarity.
          <br />
          Every day.
        </h1>
        <p>Your spending journal, wherever life takes you.</p>
        <Sprout size={100} strokeWidth={1.8} />
      </div>
      <form className="auth-form" onSubmit={submit}>
        <h1>{useLink ? "Sign in by email" : "Welcome to Penny"}</h1>
        <p>
          {useLink
            ? "Open the one-time link on this device. You can then set a password under My account."
            : "Use the same account on your phone and laptop."}
        </p>
        <label>
          Email address
          <input
            type="email"
            name="email"
            required
            autoComplete="username"
            value={email}
            disabled={busy}
            onChange={(e) => {
              setEmail(e.target.value);
              setSent(false);
              setError("");
            }}
            placeholder="you@example.com"
          />
        </label>
        {!useLink && <PasswordField label="Password" name="password" current />}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {sent && (
          <div className="auth-feedback" role="status">
            Check your inbox and open the newest link on this device.
          </div>
        )}
        <button className="primary" disabled={busy || sent}>
          {busy
            ? useLink
              ? "Sending…"
              : "Signing in…"
            : useLink
              ? sent
                ? "Link sent"
                : "Email me a sign-in link"
              : "Sign in"}
        </button>
        <button
          type="button"
          className="text-button auth-switch"
          disabled={busy}
          onClick={() => {
            setUseLink(!useLink);
            setSent(false);
            setError("");
          }}
        >
          {useLink ? <KeyRound size={16} /> : <Mail size={16} />}
          {useLink
            ? "Use a password"
            : "Forgot your password? Use an email link"}
        </button>
        <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={onDemo}
        >
          Explore the demo first
        </button>
      </form>
    </div>
  );
}
