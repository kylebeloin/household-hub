import { Navigate, useLocation } from "react-router";
import { useUser, useUserStore } from "../../../contexts/user";
import { useFormInput } from "../../../view-models/useFormInput";
import { Form, type IFormMessages } from "../../forms/Form";
import { FormGroup, FormRow } from "../../forms/FormGroup";
import { FormMessages } from "../../forms/FormMessages";
import { SubmitButton } from "../../forms/SubmitButton";
import { TextField } from "../../forms/TextField";
import { AuthBoundary } from "../AuthBoundary";
import { LoginFallback } from "./Fallback";
import type { ILoginFormInputs } from "./ILoginFormInputs";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

const defaults: ILoginFormInputs = { email: "", password: "" };

const messages: IFormMessages = {
  failed: {
    key: "login-failed",
    message: "Unable to sign in. Please try again.",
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
  const user = useUser();
  const { login } = useUserStore();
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
    <Form action={signIn} messages={messages}>
      <FormGroup>
        <FormRow>
          <TextField
            label="Email"
            type="email"
            autoComplete="username"
            required
            {...bind("email")}
          />
        </FormRow>
        <FormRow>
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            {...bind("password")}
          />
        </FormRow>
      </FormGroup>
      <FormMessages />
      <SubmitButton label="Sign in" pendingLabel="Signing in…" />
    </Form>
  );
}

export function Login() {
  return (
    <Card className={styles.card} aria-labelledby="login-heading">
      <h1 className={styles.heading} id="login-heading">
        Sign in
      </h1>
      <AuthBoundary fallback={<LoginFallback />}>
        <LoginForm />
      </AuthBoundary>
    </Card>
  );
}
