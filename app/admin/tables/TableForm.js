"use client";
import { useActionState } from "react";
import { createTable } from "../actions";
import FormMessage from "@/app/components/FormMessage";

export default function TableForm() {
  const [state, action, pending] = useActionState(createTable, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="block">
        <span className="text-sm text-stone-600">New table name / number</span>
        <input name="label" required maxLength={40} placeholder="e.g. 12 or Patio 3" className="input mt-1" />
      </label>
      <button disabled={pending} className="btn-primary">{pending ? "Adding…" : "Add table"}</button>
      <FormMessage state={state} />
    </form>
  );
}
