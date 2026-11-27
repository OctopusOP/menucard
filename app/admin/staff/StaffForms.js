"use client";
import { useActionState } from "react";
import { createStaff, resetStaffPassword } from "../actions";
import FormMessage from "@/app/components/FormMessage";

export function CreateStaffForm() {
  const [state, action, pending] = useActionState(createStaff, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="text-sm text-stone-600">Username</span>
        <input name="username" required pattern="[a-zA-Z0-9._\-]{3,32}" maxLength={32}
          autoCapitalize="none" spellCheck={false} autoComplete="off" className="input mt-1" />
      </label>
      <label className="block">
        <span className="text-sm text-stone-600">Display name</span>
        <input name="display_name" required maxLength={60} className="input mt-1" />
      </label>
      <label className="block">
        <span className="text-sm text-stone-600">Role</span>
        <select name="role" defaultValue="staff" className="input mt-1">
          <option value="staff">Staff — orders and availability</option>
          <option value="admin">Admin — everything</option>
        </select>
      </label>
      <label className="block">
        <span className="text-sm text-stone-600">Starting password (10+ characters)</span>
        <input name="password" type="password" required minLength={10} maxLength={128}
          autoComplete="new-password" className="input mt-1" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="btn-primary">{pending ? "Creating…" : "Create account"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function ResetPasswordForm({ staffId, username }) {
  const [state, action, pending] = useActionState(resetStaffPassword, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`Reset ${username}'s password? They'll be signed out everywhere.`)) e.preventDefault();
      }}
      className="flex flex-col gap-1"
    >
      <input type="hidden" name="staffId" value={staffId} />
      <button disabled={pending} className="btn-secondary">Reset password</button>
      {state?.ok && (
        <p role="status" className="max-w-xs select-all rounded bg-amber-50 p-2 font-mono text-xs text-amber-900">
          {state.ok}
        </p>
      )}
      {state?.error && <p role="alert" className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
