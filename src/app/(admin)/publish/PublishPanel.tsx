"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ExternalLink, LoaderCircle, RefreshCw } from "lucide-react";
import { republish } from "@/app/actions/publish";
import { StatusText, useSaver } from "@/components/form";
import type { SaveRecord } from "@/lib/store/types";

const LABEL: Record<SaveRecord["state"], { text: string; cls: string }> = {
  publishing: { text: "Publishing…", cls: "bg-amber-100 text-amber-800" },
  published: { text: "Published", cls: "bg-green-100 text-green-800" },
  failed: { text: "Failed", cls: "bg-maroon-100 text-maroon-800" },
  saved: { text: "Saved", cls: "bg-cream-200 text-ink" },
};

export function PublishPanel({ history, live }: { history: SaveRecord[]; live: boolean }) {
  const router = useRouter();
  const { pending, status, run } = useSaver();
  const busy = history.some((h) => h.state === "publishing");
  const latest = history[0];

  // while a build is running, check again every 15 seconds
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [busy, router]);

  return (
    <div className="space-y-4">
      {live && latest && (
        <div className={`card flex flex-wrap items-center gap-3 ${latest.state === "failed" ? "border-maroon-300" : ""}`}>
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${LABEL[latest.state].cls}`}>
            {latest.state === "publishing" && <LoaderCircle className="mr-1 inline size-4 animate-spin" />}
            {LABEL[latest.state].text}
          </span>
          <p className="min-w-0 flex-1 text-sm">
            {latest.state === "publishing" && "Your latest changes are being published. This page updates by itself."}
            {latest.state === "published" && "The website shows your latest changes."}
            {latest.state === "failed" && "The last publish did not finish. Your changes are saved – try publishing again."}
            {latest.state === "saved" && "Saved. (Publishing status is not available for this site.)"}
          </p>
          {(latest.state === "failed" || latest.state === "saved") && (
            <button type="button" className="btn btn-sm" disabled={pending} onClick={() => run(() => republish(), () => router.refresh())}>
              <RefreshCw className="size-4" /> Publish again
            </button>
          )}
        </div>
      )}
      <StatusText status={status} />
      <div className="card !p-0">
        <div className="flex items-center justify-between border-b border-cream-200 px-4 py-3">
          <h2 className="section-title">Recent saves</h2>
          <button type="button" className="btn-outline btn-sm" onClick={() => router.refresh()}><RefreshCw className="size-4" /> Check now</button>
        </div>
        <ul className="divide-y divide-cream-200">
          {history.map((h) => (
            <li key={h.id + h.date} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${LABEL[h.state].cls}`}>{LABEL[h.state].text}</span>
              <span className="min-w-0 flex-1 truncate">{h.message}</span>
              <time className="text-xs text-muted" dateTime={h.date}>{new Date(h.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
              {h.url && <a href={h.url} target="_blank" rel="noreferrer" className="text-xs text-maroon-700 underline">details <ExternalLink className="inline size-3" /></a>}
            </li>
          ))}
          {!history.length && <li className="px-4 py-6 text-center text-sm text-muted">No saves yet{live ? "" : " since the admin was started"}.</li>}
        </ul>
      </div>
    </div>
  );
}
