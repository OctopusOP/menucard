"use client";
import { useActionState } from "react";
import { saveSettings } from "../actions";
import FormMessage from "@/app/components/FormMessage";

export default function SettingsForm({ settings }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-sm text-stone-600">Cafe name</span>
        <input name="cafe_name" required maxLength={80} defaultValue={settings.cafe_name} className="input mt-1" />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="accepting_orders" defaultChecked={settings.accepting_orders} className="mt-1" />
        <span>
          Accept orders from table QR codes
          <span className="block text-stone-500">Turn off when closed — guests can still see the menu.</span>
        </span>
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn-primary">{pending ? "Saving…" : "Save"}</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
