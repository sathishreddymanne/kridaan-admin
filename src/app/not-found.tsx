import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="font-serif text-3xl font-bold text-maroon-800">Not found</h1>
      <p className="text-sm text-muted">This page or product does not exist (it may have been deleted).</p>
      <Link href="/" className="btn-primary">Back to dashboard</Link>
    </div>
  );
}
