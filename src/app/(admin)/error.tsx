"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg space-y-3 text-center">
      <h1 className="font-serif text-2xl font-bold text-maroon-800">Could not load this page</h1>
      <p className="text-sm text-muted">{error.message || "Something went wrong while reading the website content."}</p>
      <button className="btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
