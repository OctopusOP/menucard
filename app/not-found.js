import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-stone-600">
          If you scanned a table QR code, it may have been replaced. Please ask a staff member.
        </p>
        <Link href="/" className="btn-secondary mt-4">See the menu</Link>
      </div>
    </main>
  );
}
