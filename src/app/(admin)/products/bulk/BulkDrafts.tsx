"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { CheckSquare, ImagePlus, Images, Plus, X, LayoutGrid, List, LoaderCircle, Rocket, Sparkles, Split, Square, Trash2 } from "lucide-react";
import { addCategory } from "@/app/actions/categories";
import { createDrafts, deleteDrafts, joinDrafts, publishDrafts, saveDrafts, splitDraft, type DraftInput } from "@/app/actions/products";
import { SaveBar, StatusText, discountOf, usePhotoUpload, useSaver } from "@/components/form";
import { strip } from "@/components/list";
import { toast } from "@/components/toast";
import { suggestFor } from "@/lib/client/ai";
import { assetUrl } from "@/lib/client/images";
import { AVAILABILITY, FLAGS, TAG_PRESETS, type Availability, type Draft } from "@/lib/types";

type Row = Omit<DraftInput, "price" | "originalPrice"> & { price: string; originalPrice: string; image: string; morePhotos?: string[]; open?: boolean };
const toRow = (d: Draft): Row => ({ ...d, price: d.price == null ? "" : String(d.price), originalPrice: d.originalPrice == null ? "" : String(d.originalPrice) });
const toInput = ({ open: _o, image: _i, morePhotos: _m, ...r }: Row): DraftInput => (void _o, void _i, void _m, { ...r, price: r.price || null, originalPrice: r.originalPrice || null });

const NEW_CAT = "__new_category__";

/** small pop-up to add a category without leaving Bulk upload */
function NewCategoryDialog({
  mains,
  onClose,
  onAdded,
}: {
  mains: { slug: string; name: string }[];
  onClose: () => void;
  onAdded: (c: { slug: string; name: string; parent: string | null }) => void;
}) {
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  function add() {
    if (!name.trim()) return;
    setError("");
    start(async () => {
      const r = await addCategory({ name, parent: parent || null });
      if (!r.ok || !r.data) return setError(r.ok ? "Could not add – please try again." : r.error);
      const main = mains.find((m) => m.slug === parent);
      toast(r.message);
      onAdded({ slug: r.data.slug, name: main ? `${main.name} › ${name.trim()}` : name.trim(), parent: parent || null });
    });
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Add a new category" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <p className="font-medium">Add a new category</p>
          <button type="button" className="grid size-9 place-items-center rounded-full hover:bg-cream-100" onClick={onClose} aria-label="Close"><X className="size-4" /></button>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Name</span>
          <input className="input" value={name} maxLength={40} placeholder="e.g. Girls Frocks" autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Where</span>
          <select className="input" value={parent} onChange={(e) => setParent(e.target.value)}>
            <option value="">New main category (like Sarees)</option>
            {mains.map((m) => <option key={m.slug} value={m.slug}>Inside {m.name}</option>)}
          </select>
        </label>
        {error && <p className="text-sm text-maroon-700" role="alert">{error}</p>}
        <button type="button" className="btn btn-sm w-full" disabled={busy || !name.trim()} onClick={add}>
          {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />} Add category
        </button>
      </div>
    </div>
  );
}

function nameFromFile(file: string) {
  const base = file.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  if (!base || /^(img|dsc|pxl|whatsapp|image|photo|screenshot)\b|^\d+$/i.test(base)) return "";
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function BulkDrafts({
  drafts,
  categories: cats0,
  aiEnabled,
  autoAi = false,
}: {
  drafts: Draft[];
  categories: { slug: string; name: string; parent?: string | null }[];
  aiEnabled: boolean;
  autoAi?: boolean;
}) {
  const router = useRouter();
  const init = useMemo(() => drafts.map(toRow), [drafts]);
  const [rows, setRows] = useState<Row[]>(init);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [view, setView] = useState<"grid" | "table">("table");
  const [uploading, setUploading] = useState(0);
  const [aiBusy, setAiBusy] = useState<Set<string>>(new Set());
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});
  const [defCat, setDefCat] = useState("");
  const [oneProduct, setOneProduct] = useState(false);
  const [categories, setCategories] = useState(cats0);
  // "+ New category" chosen in a dropdown: where to put the new category once it is made
  const [newCatFor, setNewCatFor] = useState<null | ((slug: string) => void)>(null);
  const pickCat = (v: string, set: (slug: string) => void) => (v === NEW_CAT ? setNewCatFor(() => set) : set(v));
  const catOptions = (
    <>
      {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      <option value={NEW_CAT}>＋ New category…</option>
    </>
  );
  const [bulk, setBulk] = useState({ price: "", originalPrice: "", category: "", availability: "", tag: "", flag: "" });
  const [, startNav] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const { handle } = usePhotoUpload();
  const { pending, status, run, setStatus } = useSaver();

  // compare with what is saved on the server (rows added/removed here are already saved)
  const clean = (r: Row[]) => strip(r.map(toInput).sort((a, b) => a.id.localeCompare(b.id)));
  const ids = new Set(rows.map((r) => r.id));
  const dirty = clean(rows) !== clean(init.filter((r) => ids.has(r.id)));
  const up = (id: string, p: Partial<Row>) => setRows((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const chosen = rows.filter((r) => sel.has(r.id));
  const allSel = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

  // ---------- upload: each photo becomes a draft ----------
  async function addFiles(files: File[]) {
    setStatus(null);
    if (dirty) return setStatus({ kind: "error", text: "Please save your changes first, then add more photos." });
    const list = files.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type)).slice(0, 60);
    if (list.length < files.length) toast("Some files were skipped – only JPG, PNG or WebP photos up to 60 at a time.");
    if (!list.length) return;
    setUploading(list.length);
    const staged: { token: string; name: string; file: File }[] = [];
    for (const f of list) {
      const v = await handle(f, { max: 1600 });
      if (v && "token" in v) staged.push({ token: v.token, name: nameFromFile(f.name), file: f });
      setUploading((n) => n - 1);
    }
    if (!staged.length) return setStatus({ kind: "error", text: "Could not upload the photos. Please try again." });
    const res = await createDrafts(staged.map(({ token, name }) => ({ token, name })), { category: defCat, oneProduct });
    if (!res.ok) return setStatus({ kind: "error", text: res.error });
    toast(res.message);
    const made = res.data!.drafts;
    setRows((xs) => [...made.map(toRow), ...xs]);
    startNav(() => router.refresh());
    if (autoAi && aiEnabled) {
      // analyse the original files straight away (suggestions only – nothing is published)
      made.forEach((d, i) => analyze(d.id, staged[i].file, staged[i].name));
    }
  }

  // ---------- AI ----------
  async function analyze(id: string, photo?: Blob, hint = "") {
    setAiBusy((s) => new Set(s).add(id));
    setAiErrors((e) => ({ ...e, [id]: "" }));
    try {
      const row = rows.find((r) => r.id === id);
      const blob: Blob = photo ? photo : await fetch(assetUrl(row!.image)).then((r) => r.blob());
      const res = await suggestFor(blob, hint || row?.name || "");
      if (!res.ok) return setAiErrors((e) => ({ ...e, [id]: res.error }));
      const s = res.data!;
      setRows((xs) =>
        xs.map((x) =>
          x.id !== id
            ? x
            : {
                ...x,
                // only fill what is empty – never overwrite what the owner typed
                name: x.name.trim() ? x.name : s.title,
                category: x.category || s.category,
                description: x.description.trim() ? x.description : s.description,
                colors: x.colors?.length ? x.colors : s.colors,
                occasions: x.occasions?.length ? x.occasions : s.occasions,
                fabricType: x.fabricType || s.fabric,
                tags: [...new Set([...x.tags, ...s.tags, ...s.placement.filter((p) => p === "festive" || p === "special-offer")])].slice(0, 15),
                keywords: s.keywords,
                isTrending: x.isTrending || s.placement.includes("trending"),
                isFeatured: x.isFeatured || s.placement.includes("featured"),
                aiSuggested: true,
                open: true,
              },
        ),
      );
      if (s.notes) setAiErrors((e) => ({ ...e, [id]: `AI note: ${s.notes}` }));
    } catch {
      setAiErrors((e) => ({ ...e, [id]: "AI analysis failed. Please try again." }));
    } finally {
      setAiBusy((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    }
  }
  async function analyzeSelected() {
    for (const r of chosen) await analyze(r.id);
  }

  // ---------- bulk apply ----------
  function applyBulk() {
    if (!chosen.length) return;
    const price = bulk.price.trim();
    const mrp = bulk.originalPrice.trim();
    if (price && mrp && Number(mrp) <= Number(price)) return setStatus({ kind: "error", text: "MRP must be higher than the price." });
    setRows((xs) =>
      xs.map((x) => {
        if (!sel.has(x.id)) return x;
        const n = { ...x };
        if (price) n.price = price;
        if (mrp) n.originalPrice = mrp === "0" ? "" : mrp;
        if (bulk.category) n.category = bulk.category;
        if (bulk.availability) n.availability = bulk.availability as Availability;
        if (bulk.tag) n.tags = [...new Set([...n.tags, bulk.tag])];
        if (bulk.flag) {
          const [k, v] = bulk.flag.split(":");
          (n as unknown as Record<string, boolean>)[k] = v === "1";
        }
        return n;
      }),
    );
    setBulk({ price: "", originalPrice: "", category: "", availability: "", tag: "", flag: "" });
    toast(`Applied to ${chosen.length} draft(s) – remember to save`);
  }

  // ---------- photos of one product ----------
  function joinSelected() {
    const ids = rows.filter((r) => sel.has(r.id)).map((r) => r.id);
    const count = rows.filter((r) => sel.has(r.id)).reduce((n, r) => n + 1 + (r.morePhotos?.length ?? 0), 0);
    if (!confirm(`Join these ${count} photos into ONE product? The first one's name, price and category are kept.`)) return;
    run(() => joinDrafts(rows.map(toInput), ids), (r) => {
      const d = r.data!.draft;
      setRows((xs) => xs.filter((x) => x.id === d.id || !ids.includes(x.id)).map((x) => (x.id === d.id ? { ...toRow(d), open: x.open } : x)));
      setSel(new Set());
      startNav(() => router.refresh());
    });
  }
  function separate(id: string) {
    if (dirty) return setStatus({ kind: "error", text: "Please save your changes first." });
    if (!confirm("Separate these photos? Each photo becomes its own draft again.")) return;
    run(() => splitDraft(id), (r) => {
      const made = r.data!.drafts.map(toRow);
      setRows((xs) => xs.flatMap((x) => (x.id === id ? made : [x])));
      startNav(() => router.refresh());
    });
  }
  const photosOf = (r: Row) => (
    r.morePhotos?.length ? (
      <div className="flex flex-wrap items-center gap-1.5">
        {r.morePhotos.map((m) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={m} src={assetUrl(m)} alt="" className="h-12 w-9 rounded-md bg-cream-100 object-cover" />
        ))}
        <span className="text-xs text-muted">{1 + r.morePhotos.length} photos in this product</span>
        <button type="button" className="text-xs text-maroon-700 underline" onClick={() => separate(r.id)}><Split className="inline size-3" /> Separate</button>
      </div>
    ) : null
  );

  const ready = (r: Row) => r.name.trim() && r.price && r.category;
  const missing = (r: Row) => `needs ${[!r.name.trim() && "name", !r.price && "price", !r.category && "category"].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " & $1")}`;

  return (
    <div className="space-y-4">
      {/* upload */}
      <div
        className="card flex flex-col items-center gap-3 border-2 border-dashed border-gold-400/60 !py-8 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); addFiles([...e.dataTransfer.files]); }}
      >
        <ImagePlus className="size-8 text-gold-600" />
        <p className="font-medium">{uploading ? `Uploading… ${uploading} left` : "Drop product photos here, or choose them"}</p>
        <p className="max-w-md text-xs text-muted">
          Fill in name, price &amp; category, then tap <b>Publish</b> – published products leave this list and go on the website. Each photo becomes its own product – unless you tick the box below. Several photos of one product? Tick it, or later select them and tap <b>Join into one product</b>. Photos are resized (your originals are not changed) and kept as <b>drafts</b> – nothing appears on the website until you publish.
          {autoAi && aiEnabled ? " Each photo is analysed by AI right away; you review every suggestion." : ""}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <select className="input !h-10 w-auto" value={defCat} onChange={(e) => pickCat(e.target.value, setDefCat)} aria-label="Category for new photos">
            <option value="">Category: decide later</option>
            {catOptions}
          </select>
          <label className="flex items-center gap-2 rounded-full border border-cream-300 bg-white px-3 py-2 text-sm">
            <input type="checkbox" className="size-4 accent-maroon-700" checked={oneProduct} onChange={(e) => setOneProduct(e.target.checked)} />
            All chosen photos are <b>one product</b>
          </label>
          <button type="button" className="btn" disabled={uploading > 0} onClick={() => input.current?.click()}>
            {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} Choose photos
          </button>
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; addFiles(f); }} />
      </div>

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-outline btn-sm" onClick={() => setSel(allSel ? new Set() : new Set(rows.map((r) => r.id)))}>
              {allSel ? <CheckSquare className="size-4" /> : <Square className="size-4" />} {allSel ? "Unselect all" : `Select all ${rows.length}`}
            </button>
            <span className="text-sm text-muted">{rows.filter(ready).length} of {rows.length} ready to publish</span>
            {rows.some(ready) && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={pending}
                onClick={() => {
                  const ids = rows.filter(ready).map((r) => r.id);
                  if (!confirm(`Publish ${ids.length} ready product(s) to the website? They leave this list and appear on the website in 1–2 minutes.`)) return;
                  run(() => publishDrafts(rows.map(toInput), ids), () => { setRows((xs) => xs.filter((x) => !ids.includes(x.id))); setSel(new Set()); router.refresh(); });
                }}
              >
                <Rocket className="size-4" /> Publish {rows.filter(ready).length} ready
              </button>
            )}
            <span className="ml-auto flex gap-1">
              <button type="button" className={view === "table" ? "btn btn-sm" : "btn-outline btn-sm"} onClick={() => setView("table")} aria-label="List view"><List className="size-4" /></button>
              <button type="button" className={view === "grid" ? "btn btn-sm" : "btn-outline btn-sm"} onClick={() => setView("grid")} aria-label="Grid view"><LayoutGrid className="size-4" /></button>
            </span>
          </div>

          {/* bulk bar */}
          {chosen.length > 0 && (
            <div className="card sticky top-[7.6rem] z-10 space-y-2 border-gold-400 !bg-gold-200/70 !p-3 backdrop-blur lg:top-2">
              <p className="text-sm font-medium">{chosen.length} selected – set for all of them:</p>
              <div className="flex flex-wrap gap-2">
                <input className="input !h-9 w-28" inputMode="numeric" placeholder="Price ₹" value={bulk.price} onChange={(e) => setBulk((b) => ({ ...b, price: e.target.value.replace(/\D/g, "") }))} />
                <input className="input !h-9 w-28" inputMode="numeric" placeholder="MRP ₹" value={bulk.originalPrice} onChange={(e) => setBulk((b) => ({ ...b, originalPrice: e.target.value.replace(/\D/g, "") }))} />
                <select className="input !h-9 w-auto" value={bulk.category} onChange={(e) => pickCat(e.target.value, (v) => setBulk((b) => ({ ...b, category: v })))}>
                  <option value="">Category…</option>
                  {catOptions}
                </select>
                <select className="input !h-9 w-auto" value={bulk.availability} onChange={(e) => setBulk((b) => ({ ...b, availability: e.target.value }))}>
                  <option value="">Stock…</option>
                  {AVAILABILITY.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
                <select className="input !h-9 w-auto" value={bulk.flag} onChange={(e) => setBulk((b) => ({ ...b, flag: e.target.value }))}>
                  <option value="">Show in…</option>
                  {FLAGS.map((f) => <option key={f.key} value={`${f.key}:1`}>{f.label}</option>)}
                  {FLAGS.map((f) => <option key={f.key + "0"} value={`${f.key}:0`}>Not {f.label.toLowerCase()}</option>)}
                </select>
                <select className="input !h-9 w-auto" value={bulk.tag} onChange={(e) => setBulk((b) => ({ ...b, tag: e.target.value }))}>
                  <option value="">Add tag…</option>
                  {TAG_PRESETS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <button type="button" className="btn btn-sm" onClick={applyBulk}>Apply</button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-gold-400/40 pt-2">
                {chosen.length > 1 && (
                  <button type="button" className="btn btn-sm" disabled={pending} onClick={joinSelected}>
                    <Images className="size-4" /> Join {chosen.length} into one product
                  </button>
                )}
                {aiEnabled && (
                  <button type="button" className="btn-outline btn-sm" disabled={aiBusy.size > 0} onClick={analyzeSelected}>
                    <Sparkles className="size-4" /> Analyze {chosen.length} with AI
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={pending}
                  onClick={() =>
                    confirm(`Publish ${chosen.length} product(s) to the website?`) &&
                    run(() => publishDrafts(rows.map(toInput), [...sel]), () => { setRows((xs) => xs.filter((x) => !sel.has(x.id))); setSel(new Set()); router.refresh(); })
                  }
                >
                  <Rocket className="size-4" /> Publish {chosen.length}
                </button>
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  disabled={pending}
                  onClick={() =>
                    confirm(`Delete ${chosen.length} draft(s) and their photos? This cannot be undone.`) &&
                    run(() => deleteDrafts([...sel]), () => { setRows((xs) => xs.filter((x) => !sel.has(x.id))); setSel(new Set()); router.refresh(); })
                  }
                >
                  <Trash2 className="size-4" /> Delete {chosen.length}
                </button>
              </div>
            </div>
          )}
          <StatusText status={status} />

          <ul className={view === "grid" ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" : "space-y-2"}>
            {rows.map((r) => {
              const off = discountOf(Number(r.price) || 0, Number(r.originalPrice) || null);
              const busy = aiBusy.has(r.id);
              const note = aiErrors[r.id];
              const check = (
                <input type="checkbox" className="size-5 shrink-0 accent-maroon-700" checked={sel.has(r.id)} aria-label={`Select ${r.name || "photo"}`} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} />
              );
              const badge = r.aiSuggested && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[0.68rem] font-medium text-violet-800" title="Filled by AI – please check before publishing">
                  <Sparkles className="size-3" /> AI suggestion
                </span>
              );
              const aiBtn = aiEnabled && (
                <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => analyze(r.id)}>
                  {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {busy ? "Analyzing…" : "Analyze with AI"}
                </button>
              );
              if (view === "grid") {
                return (
                  <li key={r.id} className={`card space-y-2 !p-2 ${sel.has(r.id) ? "ring-2 ring-gold-500" : ""}`}>
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={assetUrl(r.image)} alt="" className="aspect-[3/4] w-full rounded-lg bg-cream-100 object-cover" />
                      <span className="absolute left-1.5 top-1.5 rounded bg-white/90 p-1">{check}</span>
                    </div>
                    <input className="input !h-9 !text-sm" placeholder="Product name" value={r.name} onChange={(e) => up(r.id, { name: e.target.value })} />
                    <div className="flex gap-1.5">
                      <input className="input !h-9 !text-sm" inputMode="numeric" placeholder="₹ Price" value={r.price} onChange={(e) => up(r.id, { price: e.target.value.replace(/\D/g, "") })} />
                      <input className="input !h-9 !text-sm" inputMode="numeric" placeholder="MRP" value={r.originalPrice} onChange={(e) => up(r.id, { originalPrice: e.target.value.replace(/\D/g, "") })} />
                    </div>
                    <select className="input !h-9 !text-sm" value={r.category} onChange={(e) => pickCat(e.target.value, (v) => up(r.id, { category: v }))}>
                      <option value="">Category…</option>
                      {catOptions}
                    </select>
                    {photosOf(r)}
                    <div className="flex flex-wrap items-center gap-1">{badge}{off > 0 && <span className="text-xs text-success">{off}% off</span>}{!ready(r) && <span className="text-[0.68rem] text-maroon-700">{missing(r)}</span>}</div>
                    {aiBtn}
                    {note && <p className="text-[0.7rem] text-muted">{note}</p>}
                  </li>
                );
              }
              return (
                <li key={r.id} className={`card !p-3 ${sel.has(r.id) ? "ring-2 ring-gold-500" : ""}`}>
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center gap-2">
                      {check}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={assetUrl(r.image)} alt="" className="h-24 w-[4.5rem] rounded-lg bg-cream-100 object-cover" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="grid gap-2 sm:grid-cols-[1fr_6.5rem_6.5rem_minmax(9rem,12rem)]">
                        <input className="input !h-10" placeholder="Product name" value={r.name} onChange={(e) => up(r.id, { name: e.target.value })} aria-label="Product name" />
                        <input className="input !h-10" inputMode="numeric" placeholder="₹ Price" value={r.price} onChange={(e) => up(r.id, { price: e.target.value.replace(/\D/g, "") })} aria-label="Price" />
                        <input className="input !h-10" inputMode="numeric" placeholder="MRP (opt.)" value={r.originalPrice} onChange={(e) => up(r.id, { originalPrice: e.target.value.replace(/\D/g, "") })} aria-label="MRP" />
                        <select className="input !h-10" value={r.category} onChange={(e) => pickCat(e.target.value, (v) => up(r.id, { category: v }))} aria-label="Category">
                          <option value="">Category…</option>
                          {catOptions}
                        </select>
                      </div>
                      {photosOf(r)}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {badge}
                        <select className="input !h-8 w-auto !text-xs" value={r.availability} onChange={(e) => up(r.id, { availability: e.target.value as Availability })} aria-label="Stock">
                          {AVAILABILITY.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                        </select>
                        {off > 0 && <span className="text-success">{off}% off</span>}
                        {r.category && <span className="text-muted">{catName[r.category]}</span>}
                        {r.tags.map((t) => (
                          <button key={t} type="button" className="rounded-full bg-cream-100 px-2 py-0.5 hover:bg-maroon-100" title="Remove tag" onClick={() => up(r.id, { tags: r.tags.filter((x) => x !== t) })}>#{t} ×</button>
                        ))}
                        {!ready(r) && <span className="text-maroon-700">{missing(r)}</span>}
                        <button type="button" className="ml-auto text-maroon-700 underline" onClick={() => up(r.id, { open: !r.open })}>{r.open ? "Less" : "More details"}</button>
                      </div>
                      {r.open && (
                        <div className="space-y-2 rounded-xl bg-cream-50 p-2">
                          <textarea className="input" rows={3} placeholder="Description" value={r.description} onChange={(e) => up(r.id, { description: e.target.value })} aria-label="Description" />
                          <div className="flex flex-wrap gap-1.5">
                            {FLAGS.map((f) => (
                              <label key={f.key} className="flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-2.5 py-1 text-xs">
                                <input type="checkbox" className="accent-maroon-700" checked={r[f.key]} onChange={(e) => up(r.id, { [f.key]: e.target.checked } as Partial<Row>)} /> {f.label}
                              </label>
                            ))}
                          </div>
                          {(r.fabricType || r.colors?.length || r.keywords?.length) && (
                            <p className="text-xs text-muted">
                              {r.fabricType && <>Fabric: <b>{r.fabricType}</b> · </>}
                              {r.colors?.length ? <>Colours: {r.colors.join(", ")} · </> : null}
                              {r.keywords?.length ? <>Search words: {r.keywords.join(", ")}</> : null}
                              {" "}<button type="button" className="underline" onClick={() => up(r.id, { fabricType: "", colors: null, keywords: [] })}>clear</button>
                            </p>
                          )}
                          {r.aiSuggested && (
                            <button type="button" className="btn-outline btn-sm" onClick={() => up(r.id, { aiSuggested: false })}>✓ I checked the AI suggestions</button>
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {aiBtn}
                        {note && <span className="text-xs text-muted">{note}</span>}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <SaveBar dirty={dirty} pending={pending} status={null} onSave={() => run(() => saveDrafts(rows.map(toInput)), () => router.refresh())} disabled={!dirty} />
        </>
      )}
      {!rows.length && <p className="text-center text-sm text-muted">No drafts yet.</p>}
      {newCatFor && (
        <NewCategoryDialog
          mains={categories.filter((c) => !c.parent)}
          onClose={() => setNewCatFor(null)}
          onAdded={(c) => {
            setCategories((xs) => {
              if (!c.parent) return [...xs, c];
              let at = xs.findIndex((x) => x.slug === c.parent);
              while (at + 1 < xs.length && xs[at + 1].parent === c.parent) at++;
              return [...xs.slice(0, at + 1), c, ...xs.slice(at + 1)];
            });
            newCatFor(c.slug);
            setNewCatFor(null);
            startNav(() => router.refresh());
          }}
        />
      )}
    </div>
  );
}
