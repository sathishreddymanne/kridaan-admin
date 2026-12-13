"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { CheckCircle2, ImagePlus, LoaderCircle, TriangleAlert, X, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { previewOf, processImage, upload, type ImageValue } from "@/lib/client/images";
import type { ActionResult } from "@/lib/types";
import { toast } from "./toast";

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children(id)}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-cream-200 bg-cream-50 p-3 has-[:checked]:border-gold-500 has-[:checked]:bg-gold-200/30">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 accent-maroon-700" />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

type Status = { kind: "ok" | "error"; text: string } | null;

/** run a server action with a pending state and a status message */
export function useSaver() {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<Status>(null);
  function run<T>(fn: () => Promise<ActionResult<T>>, onOk?: (r: Extract<ActionResult<T>, { ok: true }>) => void) {
    setStatus(null);
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          setStatus({ kind: "ok", text: r.message });
          toast(r.message);
          onOk?.(r);
        } else setStatus({ kind: "error", text: r.error });
      } catch (e) {
        // redirect() from a server action (signed out) is handled by Next; anything else is shown
        if (!(e instanceof Error) || e.message.includes("NEXT_REDIRECT")) throw e;
        console.error(e);
        // the admin was updated while this page was open: its buttons point at the old version
        const stale = /server action|failed to find|unexpected response|deployment/i.test(e.message);
        setStatus({
          kind: "error",
          text: stale
            ? "The admin was just updated. Please refresh this page (Ctrl + R or pull down) and try again – nothing was saved."
            : navigator.onLine
              ? `Could not save – please refresh the page and try again. (${e.message.slice(0, 120)})`
              : "Could not save – you seem to be offline. Check your internet and try again.",
        });
      }
    });
  }
  return { pending, status, setStatus, run };
}

/** warn before leaving with unsaved changes */
export function useDirtyGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
}

export function StatusText({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p role="status" className={`flex items-center gap-1.5 text-sm ${status.kind === "ok" ? "text-success" : "text-maroon-600"}`}>
      {status.kind === "ok" ? <CheckCircle2 className="size-4 shrink-0" /> : <TriangleAlert className="size-4 shrink-0" />}
      {status.text}
    </p>
  );
}

/** sticky bar at the bottom of editors */
export function SaveBar({
  dirty,
  pending,
  status,
  onSave,
  label = "Save changes",
  disabled,
  extra,
}: {
  dirty: boolean;
  pending: boolean;
  status: Status;
  onSave: () => void;
  label?: string;
  disabled?: boolean;
  extra?: ReactNode;
}) {
  useDirtyGuard(dirty && !pending);
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-cream-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-60">
      <div className="mx-auto flex max-w-6xl items-center justify-end gap-3">
        <div className="mr-auto min-w-0">
          {status ? <StatusText status={status} /> : dirty ? <p className="text-sm text-muted">You have unsaved changes</p> : null}
        </div>
        {extra}
        <button type="button" className="btn-primary min-w-32" onClick={onSave} disabled={pending || disabled}>
          {pending && <LoaderCircle className="size-4 animate-spin" />}
          {pending ? "Saving…" : label}
        </button>
      </div>
    </div>
  );
}

export type ProcessOpts = Parameters<typeof processImage>[1];

/** pick → resize in browser → upload; returns the new image value */
export function usePhotoUpload() {
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  async function handle(file: File, opts: ProcessOpts): Promise<ImageValue | null> {
    setBusy((b) => b + 1);
    setError("");
    try {
      const blob = await processImage(file, opts);
      const token = await upload(blob);
      return { token, preview: URL.createObjectURL(blob) };
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      return null;
    } finally {
      setBusy((b) => b - 1);
    }
  }
  return { busy: busy > 0, error, handle };
}

/** one image (category photo, featured card, …) */
export function ImageSlot({
  value,
  onChange,
  opts,
  aspect = "aspect-[4/3]",
  label,
  removable = false,
  onBusy,
}: {
  value: ImageValue | null;
  onChange: (v: ImageValue | null) => void;
  opts: ProcessOpts;
  aspect?: string;
  label: string;
  removable?: boolean;
  onBusy?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, handle } = usePhotoUpload();
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  return (
    <div>
      <span className="label">{label}</span>
      <div className={`relative overflow-hidden rounded-xl border border-dashed border-cream-300 bg-cream-100 ${aspect}`}>
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewOf(value)} alt="" className="absolute inset-0 size-full object-cover" />
        )}
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-1 text-sm transition ${value ? "bg-black/0 text-transparent hover:bg-black/40 hover:text-white focus-visible:bg-black/40 focus-visible:text-white" : "text-muted"}`}
          disabled={busy}
        >
          {busy ? <LoaderCircle className="size-6 animate-spin text-gold-500" /> : <ImagePlus className="size-6" />}
          {busy ? "" : value ? "Change photo" : "Add photo"}
        </button>
        {value && removable && !busy && (
          <button type="button" onClick={() => onChange(null)} className="absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full bg-white/90 text-ink shadow" aria-label="Remove photo">
            <X className="size-4" />
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-maroon-600">{error}</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) {
            const v = await handle(f, opts);
            if (v) onChange(v);
          }
        }}
      />
    </div>
  );
}

/** product photos: add many, reorder, remove; first one is the cover */
export function PhotoGrid({ value, onChange, onBusy }: { value: ImageValue[]; onChange: (v: ImageValue[]) => void; onBusy?: (b: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, handle } = usePhotoUpload();
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  const move = (i: number, d: number) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {value.map((v, i) => (
          <div key={"token" in v ? v.token : v.src} className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-cream-200 bg-cream-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewOf(v)} alt="" className="size-full object-cover" />
            {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-gold-400 px-2 py-0.5 text-[0.65rem] font-semibold text-maroon-900">Cover</span>}
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-white/90 shadow" aria-label="Remove photo">
              <X className="size-4" />
            </button>
            <div className="absolute inset-x-1 bottom-1 flex justify-between">
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="flex size-7 items-center justify-center rounded-full bg-white/90 shadow disabled:invisible" aria-label="Move left">
                <ChevronLeft className="size-4" />
              </button>
              {i > 0 && (
                <button type="button" onClick={() => onChange([v, ...value.filter((_, j) => j !== i)])} className="flex h-7 items-center gap-1 rounded-full bg-white/90 px-2 text-[0.65rem] shadow" title="Make cover photo">
                  <Star className="size-3" /> Cover
                </button>
              )}
              <button type="button" disabled={i === value.length - 1} onClick={() => move(i, 1)} className="flex size-7 items-center justify-center rounded-full bg-white/90 shadow disabled:invisible" aria-label="Move right">
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy || value.length >= 12}
          className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-cream-300 bg-cream-50 text-xs text-muted hover:border-gold-500 disabled:opacity-60"
        >
          {busy ? <LoaderCircle className="size-6 animate-spin text-gold-500" /> : <ImagePlus className="size-6" />}
          {busy ? "Uploading…" : "Add photos"}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-maroon-600">{error}</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])].slice(0, 12 - value.length);
          e.target.value = "";
          let acc = value;
          for (const f of files) {
            const v = await handle(f, { max: 1600 });
            if (v) {
              acc = [...acc, v];
              onChange(acc);
            }
          }
        }}
      />
    </div>
  );
}

export function PageTitle({ title, children, sub }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-3xl font-bold text-maroon-800">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
export const discountOf = (price: number, mrp: number | null) => (mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
