import { use } from "react";
import { Navigate, useLocation } from "react-router";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { AuthBoundary } from "../AuthBoundary";
import { useUser } from "../UserProvider";
import type { ILoginFormInputs } from "./ILoginFormInputs";
import styles from "./styles.module.css";

const defaults: ILoginFormInputs = { email: "", password: "" };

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
  const { values, bind } = useFormInput(defaults);

  const destination = getDestination(location.state?.from);

  async function signIn() {
    if (!(await login(values.email, values.password))) {
      return { error: "Email or password is incorrect." };
    }
  }

  if (user) return <Navigate to={destination} replace />;

  return (
    <section className={styles.card} aria-labelledby="login-heading">
      <h1 id="login-heading">Sign in</h1>
      <Form action={signIn} messages={messages}>
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          required
          {...bind("email")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          {...bind("password")}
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
