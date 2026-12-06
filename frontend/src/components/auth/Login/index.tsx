import { use, useState } from "react";
import { Navigate, useLocation } from "react-router";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { AuthBoundary } from "../AuthBoundary";
import { useUser } from "../UserProvider";
import styles from "./styles.module.css";

const messages: IFormMessages = {
  failed: {
    key: "login-failed",
    title: "Sign in failed",
    body: "Please try again.",
    error: "Unable to sign in. Please try again.",
  },
};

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const destination = getDestination(location.state?.from);

  async function signIn() {
    if (!(await login(email, password))) {
      return { error: "Email or password is incorrect." };
    }
  }

  if (user) return <Navigate to={destination} replace />;

  return (
    <section className={styles.card} aria-labelledby="login-heading">
      <h1 id="login-heading">Sign in</h1>
      <Form action={signIn} messages={messages}>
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
        <FormMessages />
        <SubmitButton label="Sign in" pendingLabel="Signing in…" />
      </Form>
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
