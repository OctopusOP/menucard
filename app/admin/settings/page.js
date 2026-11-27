import { requireAdmin } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/queries";
import SettingsForm from "./SettingsForm";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <div className="max-w-md">
      <h1 className="mb-4 text-xl font-semibold">Settings</h1>
      <div className="card">
        <SettingsForm settings={settings} />
      </div>
    </div>
  );
}
