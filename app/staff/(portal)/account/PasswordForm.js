"use client";
import { useActionState } from "react";
import { changeOwnPassword } from "../../actions";
import FormMessage from "@/app/components/FormMessage";

export default function PasswordForm() {
  const [state, action, pending] = useActionState(changeOwnPassword, null);
  return (
    <form action={action} className="space-y-3">
      <input name="current" type="password" autoComplete="current-password" required
        placeholder="Current password" className="input" />
      <input name="next" type="password" autoComplete="new-password" required minLength={10}
        maxLength={128} placeholder="New password (10+ characters)" className="input" />
      <input name="confirm" type="password" autoComplete="new-password" required
        placeholder="Repeat new password" className="input" />
      <FormMessage state={state} />
      <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}
