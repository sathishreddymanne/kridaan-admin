"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";

let n = 0;
/** stable React keys for list items that are not saved */
export const newKey = () => `k${Date.now().toString(36)}${++n}`;

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/** remove the "key" fields before comparing with the saved version */
export const strip = (x: unknown) => JSON.stringify(x, (key, v) => (key === "key" ? undefined : v));

/** Item header: drag handle, title, on/off, up/down, delete. */
export function ItemHead({
  title,
  i,
  count,
  onMove,
  onDelete,
  enabled,
  onToggle,
  badge,
  drag,
}: {
  title: ReactNode;
  i: number;
  count: number;
  onMove: (to: number) => void;
  onDelete?: () => void;
  enabled?: boolean;
  onToggle?: (v: boolean) => void;
  badge?: ReactNode;
  drag?: DragHandlers;
}) {
  return (
    // phones: name on its own line, buttons underneath (so long names are readable)
    <div className="mb-3 flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
      <div className="flex min-w-0 basis-full items-center gap-1.5 sm:basis-auto sm:flex-1">
        {drag && (
          <span {...drag.handle(i)} className="cursor-grab touch-none rounded-lg p-1 text-muted hover:bg-cream-100 active:cursor-grabbing" title="Drag to reorder" aria-hidden>
            <GripVertical className="size-4" />
          </span>
        )}
        <h3 className={`flex min-w-0 flex-1 items-center gap-2 font-medium ${enabled === false ? "text-muted" : ""}`}>
          <span className="min-w-0 break-words">{title}</span>
          {badge}
        </h3>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {onToggle && (
          <button
            type="button"
            className={`btn-sm inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-medium ${enabled ? "border-green-700/30 bg-green-50 text-green-800" : "border-cream-300 bg-cream-100 text-muted"}`}
            onClick={() => onToggle(!enabled)}
            aria-pressed={enabled}
          >
            {enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            {enabled ? "Shown" : "Hidden"}
          </button>
        )}
        <button type="button" className="icon-btn" disabled={i === 0} onClick={() => onMove(i - 1)} aria-label="Move up"><ArrowUp className="size-4" /></button>
        <button type="button" className="icon-btn" disabled={i === count - 1} onClick={() => onMove(i + 1)} aria-label="Move down"><ArrowDown className="size-4" /></button>
        {onDelete && <button type="button" className="icon-btn text-maroon-600" onClick={onDelete} aria-label="Delete"><Trash2 className="size-4" /></button>}
      </div>
    </div>
  );
}

export function Block({ title, sub, children, onAdd, addLabel, actions }: { title: string; sub?: ReactNode; children: ReactNode; onAdd?: () => void; addLabel?: string; actions?: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="section-title">{title}</h2>
          {sub && <p className="text-xs text-muted">{sub}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {actions}
          {onAdd && <button type="button" className="btn-outline btn-sm" onClick={onAdd}><Plus className="size-4" /> {addLabel}</button>}
        </div>
      </div>
      {children}
    </section>
  );
}

// ---------- drag & drop (pointer events: mouse + touch) ----------
export interface DragHandlers {
  handle: (i: number) => { onPointerDown: (e: React.PointerEvent) => void };
  item: (i: number) => { "data-drag-index": number; className: string };
}

/**
 * Minimal drag-to-reorder for a vertical list. Items carry data-drag-index;
 * dragging the handle moves the item to where the pointer is released.
 */
export function useDragList(onMove: (from: number, to: number) => void, dragging: number | null, setDragging: (i: number | null) => void): DragHandlers {
  return {
    handle: (i) => ({
      onPointerDown: (e) => {
        e.preventDefault();
        setDragging(i);
        const up = (ev: PointerEvent) => {
          window.removeEventListener("pointerup", up);
          setDragging(null);
          const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-drag-index]");
          const to = el ? Number(el.getAttribute("data-drag-index")) : NaN;
          if (Number.isFinite(to) && to !== i) onMove(i, to);
        };
        window.addEventListener("pointerup", up);
      },
    }),
    item: (i) => ({ "data-drag-index": i, className: dragging === i ? "opacity-50 ring-2 ring-gold-400" : dragging != null ? "ring-1 ring-dashed ring-gold-300" : "" }),
  };
}

/** start/end dates (empty = always) */
export function DateRange({ start, end, onChange }: { start: string | null; end: string | null; onChange: (v: { start: string | null; end: string | null }) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="block">
        <span className="label">Show from</span>
        <input type="date" className="input" value={start ?? ""} onChange={(e) => onChange({ start: e.target.value || null, end })} />
      </label>
      <label className="block">
        <span className="label">Until (last day)</span>
        <input type="date" className="input" value={end ?? ""} min={start ?? undefined} onChange={(e) => onChange({ start, end: e.target.value || null })} />
      </label>
      <p className="hint col-span-2 !mt-0">Leave empty to show it all the time. It appears and disappears on its own on these dates.</p>
    </div>
  );
}

/** "Live", "Starts 12 Dec", "Ended" … from start/end dates (India time) */
export function scheduleLabel(start: string | null | undefined, end: string | null | undefined, today: string): { text: string; tone: "ok" | "wait" | "off" } | null {
  if (!start && !end) return null;
  if (start && today < start) return { text: `Starts ${fmt(start)}`, tone: "wait" };
  if (end && today > end) return { text: "Ended", tone: "off" };
  return { text: end ? `Live until ${fmt(end)}` : "Live", tone: "ok" };
}
const fmt = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export function Pill({ tone, children }: { tone: "ok" | "wait" | "off"; children: ReactNode }) {
  const cls = tone === "ok" ? "bg-green-100 text-green-800" : tone === "wait" ? "bg-amber-100 text-amber-800" : "bg-cream-200 text-muted";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.7rem] font-medium ${cls}`}>{children}</span>;
}
