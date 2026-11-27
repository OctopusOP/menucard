import { requireStaff } from "@/lib/server/auth";
import PasswordForm from "./PasswordForm";

export default async function AccountPage() {
  const staff = await requireStaff();
  return (
    <div className="max-w-md">
      <h1 className="text-xl font-semibold">Your account</h1>
      <p className="mb-4 text-sm text-stone-500">
        Signed in as <b>{staff.username}</b> ({staff.role})
      </p>
      <div className="card">
        <h2 className="mb-3 font-medium">Change password</h2>
        <PasswordForm />
      </div>
    </div>
  );
}
