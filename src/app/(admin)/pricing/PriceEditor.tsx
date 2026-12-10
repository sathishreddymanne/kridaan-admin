"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, Wand2 } from "lucide-react";
import { updatePrices } from "@/app/actions/products";
import { SaveBar, discountOf, inr, useSaver } from "@/components/form";
import { assetUrl } from "@/lib/client/images";

interface Row {
  id: string;
  name: string;
  category: string;
  image: string | null;
  price: number;
  originalPrice: number | null;
}
type Draft = Record<string, { price: string; mrp: string }>;

const OPS = [
  { value: "set", label: "Set selling price to ₹", unit: "₹" },
  { value: "pct_up", label: "Increase price by %", unit: "%" },
  { value: "pct_down", label: "Reduce price by %", unit: "%" },
  { value: "amt_up", label: "Increase price by ₹", unit: "₹" },
  { value: "amt_down", label: "Reduce price by ₹", unit: "₹" },
  { value: "offer", label: "Set discount to % off MRP", unit: "%" },
  { value: "show_off", label: "Keep price, show % off (sets MRP)", unit: "%" },
  { value: "set_mrp", label: "Set MRP to ₹", unit: "₹" },
  { value: "no_mrp", label: "Remove MRP / discount", unit: "" },
] as const;
type Op = (typeof OPS)[number]["value"];

function compute(op: Op, value: number, price: number, mrp: number | null): { price: number; mrp: number | null } {
  switch (op) {
    case "set": return { price: value, mrp };
    case "pct_up": return { price: price * (1 + value / 100), mrp };
    case "pct_down": return { price: price * (1 - value / 100), mrp };
    case "amt_up": return { price: price + value, mrp };
    case "amt_down": return { price: price - value, mrp };
    case "offer": {
      const base = mrp && mrp > price ? mrp : price;
      return { price: base * (1 - value / 100), mrp: base };
    }
    case "show_off": return { price, mrp: price / (1 - value / 100) };
    case "set_mrp": return { price, mrp: value };
    case "no_mrp": return { price, mrp: null };
  }
}

const end99 = (n: number) => Math.max(99, Math.round((n + 1) / 100) * 100 - 1);

export function PriceEditor({ rows, categories, preselect }: { rows: Row[]; categories: { slug: string; name: string }[]; preselect: string[] }) {
  const router = useRouter();
  const initial = useMemo<Draft>(() => Object.fromEntries(rows.map((r) => [r.id, { price: String(r.price), mrp: r.originalPrice ? String(r.originalPrice) : "" }])), [rows]);
  const [draft, setDraft] = useState<Draft>(initial);
  const [sel, setSel] = useState<Set<string>>(new Set(preselect));
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [op, setOp] = useState<Op>("pct_down");
  const [val, setVal] = useState("");
  const [round99, setRound99] = useState(false);
  const { pending, status, run, setStatus } = useSaver();

  const shown = rows.filter((r) => (!cat || r.category === cat) && (!q || `${r.name} ${r.id}`.toLowerCase().includes(q.trim().toLowerCase())));
  const targets = sel.size ? rows.filter((r) => sel.has(r.id)) : shown;
  const changed = rows.filter((r) => draft[r.id].price !== initial[r.id].price || draft[r.id].mrp !== initial[r.id].mrp);
  const unit = OPS.find((o) => o.value === op)!.unit;

  function apply() {
    const v = Number(val);
    if (unit && (!Number.isFinite(v) || v <= 0)) return setStatus({ kind: "error", text: "Enter a number first." });
    if (unit === "%" && v >= 95) return setStatus({ kind: "error", text: "Percentage must be below 95." });
    setStatus(null);
    setDraft((d) => {
      const next = { ...d };
      for (const r of targets) {
        const cur = d[r.id];
        const res = compute(op, v, Number(cur.price) || r.price, cur.mrp ? Number(cur.mrp) : null);
        let price = Math.max(1, Math.round(res.price));
        if (round99 && !["set", "show_off", "set_mrp", "no_mrp"].includes(op)) price = end99(price);
        let mrp = res.mrp == null ? null : Math.round(res.mrp);
        if (mrp != null && round99 && op === "show_off") mrp = end99(mrp);
        if (mrp != null && mrp <= price) mrp = null;
        next[r.id] = { price: String(price), mrp: mrp ? String(mrp) : "" };
      }
      return next;
    });
  }

  function save() {
    const bad = changed.find((r) => !Number(draft[r.id].price) || (draft[r.id].mrp && Number(draft[r.id].mrp) <= Number(draft[r.id].price)));
    if (bad) return setStatus({ kind: "error", text: `Check “${bad.name}”: price is required and MRP must be higher than the price.` });
    run(
      () => updatePrices(changed.map((r) => ({ id: r.id, price: Number(draft[r.id].price), originalPrice: draft[r.id].mrp ? Number(draft[r.id].mrp) : null }))),
      () => router.refresh(),
    );
  }

  const allShown = shown.length > 0 && shown.every((r) => sel.has(r.id));

  return (
    <div className="space-y-3">
      <section className="card space-y-3 !p-3 sm:!p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Wand2 className="size-4 text-gold-600" /> Change many prices — applies to {sel.size ? `${sel.size} selected` : `all ${shown.length} shown`} product{targets.length === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap gap-2">
          <select className="input w-auto min-w-[10rem] flex-1 sm:flex-none" value={op} onChange={(e) => setOp(e.target.value as Op)} aria-label="Change">
            {OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {unit && (
            <div className="relative w-28">
              <input className="input pr-7" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Amount" placeholder="0" />
              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{unit}</span>
            </div>
          )}
          <label className="flex h-11 items-center gap-2 px-1 text-sm">
            <input type="checkbox" className="size-4 accent-maroon-700" checked={round99} onChange={(e) => setRound99(e.target.checked)} /> End prices in 99
          </label>
          <button type="button" className="btn-gold" onClick={apply} disabled={!targets.length}>Preview</button>
        </div>
      </section>

      <div className="card flex flex-wrap gap-2 !p-3">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-auto min-w-[10rem] flex-1 sm:flex-none" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        {changed.length > 0 && <button type="button" className="btn-outline" onClick={() => setDraft(initial)}>Undo all ({changed.length})</button>}
      </div>

      <div className="card overflow-hidden !p-0">
        <label className="flex items-center gap-3 border-b border-cream-200 px-3 py-2.5 text-sm text-muted">
          <input type="checkbox" className="size-5 accent-maroon-700" checked={allShown} onChange={() => setSel(allShown ? new Set() : new Set(shown.map((r) => r.id)))} />
          Select all shown
          <span className="ml-auto hidden w-[15.5rem] grid-cols-[1fr_1fr_3rem] gap-2 text-xs sm:grid"><span>Price ₹</span><span>MRP ₹</span><span>Off</span></span>
        </label>
        <ul className="divide-y divide-cream-200">
          {shown.map((r) => {
            const d = draft[r.id];
            const isChanged = d.price !== initial[r.id].price || d.mrp !== initial[r.id].mrp;
            const off = discountOf(Number(d.price) || 0, Number(d.mrp) || null);
            const upd = (k: "price" | "mrp", v: string) => setDraft((x) => ({ ...x, [r.id]: { ...x[r.id], [k]: v.replace(/\D/g, "") } }));
            return (
              <li key={r.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:flex-nowrap ${isChanged ? "bg-gold-200/30" : ""}`}>
                <input type="checkbox" className="size-5 shrink-0 accent-maroon-700" checked={sel.has(r.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} aria-label={`Select ${r.name}`} />
                <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.image && <img src={assetUrl(r.image)} alt="" loading="lazy" className="size-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1 basis-40">
                  <span className="line-clamp-1 text-sm font-medium">{r.name}</span>
                  <span className="text-xs text-muted">
                    {isChanged ? <>was {inr(r.price)}{r.originalPrice ? ` / ${inr(r.originalPrice)}` : ""}</> : r.id}
                  </span>
                </span>
                <span className="grid w-full grid-cols-[1fr_1fr_3rem] items-center gap-2 sm:w-[15.5rem]">
                  <input className="input !h-9 !text-sm" inputMode="numeric" value={d.price} onChange={(e) => upd("price", e.target.value)} aria-label="Price" />
                  <input className="input !h-9 !text-sm" inputMode="numeric" value={d.mrp} placeholder="—" onChange={(e) => upd("mrp", e.target.value)} aria-label="MRP" />
                  <span className={`text-center text-xs font-medium ${off ? "text-success" : "text-muted"}`}>{off ? `${off}%` : "—"}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <SaveBar dirty={changed.length > 0} pending={pending} status={status} onSave={save} label={`Save ${changed.length || ""} price${changed.length === 1 ? "" : "s"}`} disabled={!changed.length} />
    </div>
  );
}
