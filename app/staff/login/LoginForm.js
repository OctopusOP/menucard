"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Username</span>
        <input name="username" autoComplete="username" required maxLength={32}
          autoCapitalize="none" spellCheck={false} className="input mt-1" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Password</span>
        <input name="password" type="password" autoComplete="current-password" required
          maxLength={128} className="input mt-1" />
      </label>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
