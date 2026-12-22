"use client";
import { useActionState } from "react";
import { Field } from "../../components/ui";
import { signIn } from "./actions";

export default function LoginPage() {
  const [result, action, busy] = useActionState(signIn, { error: "", email: "" });
  return (
    <main className="login">
      <form className="panel form" action={action}>
        <img className="panel-art" src="/art/summit.webp" alt="" />
        <h1>Welcome back</h1>
        <Field label="Email"><input name="email" type="email" autoComplete="username" defaultValue={result.email} required /></Field>
        <Field label="Password"><input name="password" type="password" autoComplete="current-password" required /></Field>
        {result.error && <p className="login-error" role="alert">{result.error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="small muted">Accounts are created in your Supabase dashboard, so strangers cannot sign up.</p>
      </form>
    </main>
  );
}
