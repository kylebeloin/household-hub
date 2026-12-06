import { use, useState, type SubmitEvent } from "react";
import { Navigate, useLocation } from "react-router";
import { NotificationType, useNotification } from "../../notifications";
import { AuthBoundary } from "../AuthBoundary";
import { useUser } from "../UserProvider";
import styles from "./styles.module.css";

function getDestination(from: unknown): string {
  if (typeof from !== "string" || !from.startsWith("/")) return "/";
  try {
    const target = new URL(from, window.location.origin);
    if (
      target.origin !== window.location.origin ||
      target.pathname.replace(/\/+$/, "").toLowerCase() === "/login"
    )
      return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}

function LoginForm() {
  const { userPromise, login } = useUser();
  const user = use(userPromise);
  const location = useLocation();
  const notify = useNotification();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const destination = getDestination(location.state?.from);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      if (!(await login(email, password))) {
        setError("Email or password is incorrect.");
      }
    } catch {
      setError("Unable to sign in. Please try again.");
      notify({
        type: NotificationType.Basic,
        key: "login-failed",
        content: { title: "Sign in failed", body: "Please try again." },
        options: { isError: true },
      });
    } finally {
      setPending(false);
    }
  }

  if (user) return <Navigate to={destination} replace />;

  return (
    <section className={styles.card} aria-labelledby="login-heading">
      <h1 id="login-heading">Sign in</h1>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.label} htmlFor="email">
          Email
        </label>
        <input
          className={styles.input}
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label className={styles.label} htmlFor="password">
          Password
        </label>
        <input
          className={styles.input}
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <p className={styles.error} role="alert">
          {error}
        </p>
        <button className={styles.button} type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </section>
  );
}

export function Login() {
  return (
    <AuthBoundary>
      <LoginForm />
    </AuthBoundary>
  );
}
