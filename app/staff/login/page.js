import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/server/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "Staff sign in", robots: { index: false } };

export default async function LoginPage() {
  if (await getCurrentStaff()) redirect("/staff");
  return (
    <main className="min-h-dvh grid place-items-center bg-stone-100 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
        <h1 className="text-xl font-semibold text-stone-900">Staff sign in</h1>
        <p className="mt-1 text-sm text-stone-500">Accounts are created by an admin.</p>
        <LoginForm />
      </div>
    </main>
  );
}
