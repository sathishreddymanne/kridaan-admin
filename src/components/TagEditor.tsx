"use client";

import { useState } from "react";
import { X } from "lucide-react";

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30);

/** ready-made tags as switches + any own tag */
export function TagEditor({ value, onChange, presets }: { value: string[]; onChange: (v: string[]) => void; presets: readonly { value: string; label: string }[] }) {
  const [draft, setDraft] = useState("");
  const toggle = (t: string) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);
  const own = value.filter((t) => !presets.some((p) => p.value === t));
  const add = () => {
    const t = slug(draft);
    if (t && !value.includes(t)) onChange([...value, t]);
    setDraft("");
  };
  return (
    <div>
      <span className="label">Tags</span>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button key={p.value} type="button" aria-pressed={value.includes(p.value)} onClick={() => toggle(p.value)} className={`h-8 rounded-full border px-3 text-xs ${value.includes(p.value) ? "border-maroon-700 bg-maroon-700 text-white" : "border-cream-300 bg-white"}`}>
            {p.label}
          </button>
        ))}
        {own.map((t) => (
          <span key={t} className="inline-flex h-8 items-center gap-1 rounded-full bg-cream-100 pl-3 pr-1 text-xs">
            {t}
            <button type="button" className="grid size-6 place-items-center rounded-full hover:bg-cream-200" onClick={() => toggle(t)} aria-label={`Remove tag ${t}`}><X className="size-3.5" /></button>
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input className="input !h-9" placeholder="Own tag, e.g. pongal" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} />
        <button type="button" className="btn-outline btn-sm" onClick={add} disabled={!slug(draft)}>Add</button>
      </div>
      <p className="hint">Tags let you build home page rows and offers, e.g. a “Festive collection” row.</p>
    </div>
  );
}
