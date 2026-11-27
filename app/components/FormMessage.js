export default function FormMessage({ state }) {
  if (state?.error) return <p role="alert" className="text-sm text-red-600">{state.error}</p>;
  if (state?.ok) return <p role="status" className="text-sm text-emerald-700">{state.ok}</p>;
  return null;
}
