"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LoaderCircle, Pencil, Search, Trash2, X } from "lucide-react";
import { bulkUpdate, deleteProducts, type BulkPatch } from "@/app/actions/products";
import { StatusText, discountOf, inr, useSaver } from "@/components/form";
import { assetUrl } from "@/lib/client/images";
import { AVAILABILITY, FLAGS, TAG_PRESETS, type Availability, type FlagKey } from "@/lib/types";

export interface Row {
  id: string;
  name: string;
  category: string;
  price: number;
  originalPrice: number | null;
  image: string | null;
  availability: Availability;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  isDemo: boolean;
}

const STOCK_STYLE: Record<Availability, string> = {
  in_stock: "bg-success/10 text-success",
  limited: "bg-gold-200 text-gold-600",
  out_of_stock: "bg-maroon-100 text-maroon-700",
};

export function ProductList({ rows, categories, initialStock }: { rows: Row[]; categories: { slug: string; name: string; parent?: string | null }[]; initialStock: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [stock, setStock] = useState(initialStock);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const { pending, status, run } = useSaver();
  const catName = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c.name])), [categories]);
  const parentOf = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c.parent ?? null])), [categories]);

  const shown = rows.filter(
    (r) =>
      (!cat || r.category === cat || parentOf[r.category] === cat) &&
      (!stock || r.availability === stock) &&
      (!q || `${r.name} ${r.id}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const allShownSelected = shown.length > 0 && shown.every((r) => sel.has(r.id));
  const toggle = (id: string) => setSel((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  const apply = (patch: BulkPatch) => run(() => bulkUpdate([...sel], patch), () => router.refresh());

  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap gap-2 !p-3">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search name or code" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto min-w-[10rem] flex-1 sm:flex-none" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <select className="input w-auto min-w-[10rem] flex-1 sm:flex-none" value={stock} onChange={(e) => setStock(e.target.value)} aria-label="Availability">
          <option value="">Any stock</option>
          {AVAILABILITY.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
      </div>

      {sel.size > 0 && (
        <div className="card sticky top-[7.6rem] z-10 flex flex-wrap items-center gap-2 border-gold-400 !bg-gold-200/60 !p-3 backdrop-blur lg:top-2">
          <span className="text-sm font-medium">{sel.size} selected</span>
          <button className="icon-btn !size-8" onClick={() => setSel(new Set())} aria-label="Clear selection"><X className="size-4" /></button>
          <select
            className="input !h-9 w-auto !text-sm"
            value=""
            disabled={pending}
            onChange={(e) => e.target.value && apply({ availability: e.target.value as Availability })}
          >
            <option value="">Set stock…</option>
            {AVAILABILITY.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
          <select
            className="input !h-9 w-auto !text-sm"
            value=""
            disabled={pending}
            onChange={(e) => {
              const [key, v] = e.target.value.split(":");
              if (key) apply({ flag: { key: key as FlagKey, value: v === "1" } });
            }}
          >
            <option value="">Mark as…</option>
            {FLAGS.map((f) => <option key={f.key + "1"} value={`${f.key}:1`}>{f.label}</option>)}
            {FLAGS.map((f) => <option key={f.key + "0"} value={`${f.key}:0`}>Not {f.label.toLowerCase()}</option>)}
          </select>
          <select className="input !h-9 w-auto !text-sm" value="" disabled={pending} onChange={(e) => e.target.value && confirm(`Move ${sel.size} product(s) to “${catName[e.target.value]}”?`) && apply({ category: e.target.value })}>
            <option value="">Change category…</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <select
            className="input !h-9 w-auto !text-sm"
            value=""
            disabled={pending}
            onChange={(e) => {
              const [op, tag] = e.target.value.split(":");
              if (op === "add") apply({ addTag: tag });
              if (op === "remove") apply({ removeTag: tag });
            }}
          >
            <option value="">Tags…</option>
            {TAG_PRESETS.map((t) => <option key={"a" + t.value} value={`add:${t.value}`}>Add “{t.label}”</option>)}
            {TAG_PRESETS.map((t) => <option key={"r" + t.value} value={`remove:${t.value}`}>Remove “{t.label}”</option>)}
          </select>
          <Link href={`/pricing?ids=${[...sel].join(",")}`} className="btn-outline btn-sm">Change prices</Link>
          <button
            className="btn-danger btn-sm"
            disabled={pending}
            onClick={() => {
              if (confirm(`Delete ${sel.size} product(s) and their photos? This cannot be undone.`))
                run(() => deleteProducts([...sel]), () => { setSel(new Set()); router.refresh(); });
            }}
          >
            <Trash2 className="size-4" /> Delete
          </button>
          {pending && <LoaderCircle className="size-4 animate-spin" />}
        </div>
      )}
      <StatusText status={status} />

      <div className="card overflow-hidden !p-0">
        <label className="flex items-center gap-3 border-b border-cream-200 px-3 py-2.5 text-sm text-muted">
          <input
            type="checkbox"
            className="size-5 accent-maroon-700"
            checked={allShownSelected}
            onChange={() => setSel(allShownSelected ? new Set() : new Set(shown.map((r) => r.id)))}
          />
          Select all {shown.length} shown
        </label>
        <ul className="divide-y divide-cream-200">
          {shown.map((r) => {
            const off = discountOf(r.price, r.originalPrice);
            return (
              <li key={r.id} className={`flex items-center gap-3 px-3 py-2.5 ${sel.has(r.id) ? "bg-gold-200/25" : ""}`}>
                <input type="checkbox" className="size-5 shrink-0 accent-maroon-700" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.name}`} />
                <Link href={`/products/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="size-16 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                    {r.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={assetUrl(r.image)} alt="" loading="lazy" className="size-full object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[0.92rem] leading-snug font-medium">{r.name}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {r.id} · {catName[r.category] ?? r.category}
                      {r.isDemo && <span className="ml-1.5 rounded bg-cream-200 px-1.5 py-px">demo</span>}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <b className="text-sm">{inr(r.price)}</b>
                      {off > 0 && <><s className="text-muted">{inr(r.originalPrice!)}</s><span className="font-medium text-success">{off}% off</span></>}
                      <span className={`rounded-full px-2 py-0.5 ${STOCK_STYLE[r.availability]}`}>{AVAILABILITY.find((a) => a.value === r.availability)?.label}</span>
                      {FLAGS.filter((f) => r[f.key]).map((f) => <span key={f.key} className="rounded-full bg-cream-100 px-2 py-0.5 text-muted">{f.label}</span>)}
                    </span>
                  </span>
                  <Pencil className="hidden size-4 shrink-0 text-muted sm:block" />
                </Link>
              </li>
            );
          })}
          {!shown.length && <li className="p-8 text-center text-sm text-muted">No products match.</li>}
        </ul>
      </div>
    </div>
  );
}
