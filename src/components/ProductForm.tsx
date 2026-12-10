"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ExternalLink, LoaderCircle, Sparkles, Trash2 } from "lucide-react";
import { deleteProducts, saveProduct, type ProductInput } from "@/app/actions/products";
import { Field, PhotoGrid, SaveBar, Toggle, discountOf, useSaver } from "@/components/form";
import { COLORS, FABRICS, OCCASIONS, deriveFacets } from "@/lib/facets";
import { assetUrl, toRef, type ImageValue } from "@/lib/client/images";
import { suggestFor } from "@/lib/client/ai";
import { AVAILABILITY, FLAGS, TAG_PRESETS, type RawProduct } from "@/lib/types";
import { TagEditor } from "./TagEditor";

type Form = Omit<ProductInput, "images" | "price" | "originalPrice" | "tags" | "sortOrder"> & { price: string; originalPrice: string; images: ImageValue[]; tags: string[]; sortOrder: string };

const FLAG_HINTS: Record<string, string> = {
  isNewArrival: "Shows a “New” badge and appears in New Arrivals",
  isTrending: "Appears in Trending Now",
  isBestSeller: "Appears in Best Sellers",
  isFeatured: "Shown in the home page highlights",
};

function fromProduct(p: RawProduct | null, defaultCategory: string): Form {
  return {
    id: p?.id,
    name: p?.name ?? "",
    category: p?.category ?? defaultCategory,
    price: p ? String(p.price) : "",
    originalPrice: p?.originalPrice ? String(p.originalPrice) : "",
    description: p?.description ?? "",
    availability: p?.availability ?? "in_stock",
    isNewArrival: p?.isNewArrival ?? true,
    isTrending: p?.isTrending ?? false,
    isBestSeller: p?.isBestSeller ?? false,
    isFeatured: p?.isFeatured ?? false,
    details: {
      fabric: p?.details.fabric ?? "",
      length: p?.details.length ?? "",
      occasion: p?.details.occasion ?? "",
      care: p?.details.care ?? "",
    },
    fabricType: p?.fabricType ?? "",
    colors: p?.colors ?? null,
    occasions: p?.occasions ?? null,
    images: (p?.images ?? []).filter((s) => !s.includes("placeholder")).map((src) => ({ src })),
    tags: p?.tags ?? [],
    sortOrder: p?.sortOrder ? String(p.sortOrder) : "",
  };
}

export function ProductForm({
  product,
  categories,
  storefrontUrl,
  aiEnabled = false,
}: {
  product: RawProduct | null;
  categories: { slug: string; name: string }[];
  storefrontUrl: string;
  aiEnabled?: boolean;
}) {
  const router = useRouter();
  const initial = useMemo(() => fromProduct(product, categories[0]?.slug ?? ""), [product, categories]);
  const [f, setF] = useState<Form>(initial);
  const [uploading, setUploading] = useState(false);
  const { pending, status, run, setStatus } = useSaver();
  const del = useSaver();
  const [ai, setAi] = useState<{ busy: boolean; msg: string; filled: string[] }>({ busy: false, msg: "", filled: [] });

  /** fill EMPTY fields from the first photo – suggestions only, nothing is saved */
  async function analyze() {
    const first = f.images[0];
    if (!first) return setAi({ busy: false, msg: "Add a photo first.", filled: [] });
    setAi({ busy: true, msg: "", filled: [] });
    try {
      const blob = "token" in first ? await fetch(first.preview).then((r) => r.blob()) : await fetch(assetUrl(first.src)).then((r) => r.blob());
      const res = await suggestFor(blob, f.name);
      if (!res.ok) return setAi({ busy: false, msg: res.error, filled: [] });
      const s = res.data!;
      const filled: string[] = [];
      setF((x) => {
        const n = { ...x, details: { ...x.details } };
        if (!n.name.trim() && s.title) { n.name = s.title; filled.push("name"); }
        if (!product && s.category && categories.some((c) => c.slug === s.category) && n.category !== s.category) { n.category = s.category; filled.push("category"); }
        if (!n.description.trim() && s.description) { n.description = s.description; filled.push("description"); }
        if (!n.fabricType && s.fabric) { n.fabricType = s.fabric; filled.push("fabric"); }
        if (!n.colors?.length && s.colors.length) { n.colors = s.colors; filled.push("colours"); }
        if (!n.occasions?.length && s.occasions.length) { n.occasions = s.occasions; filled.push("occasions"); }
        if (s.tags.length) { n.tags = [...new Set([...n.tags, ...s.tags])].slice(0, 15); filled.push("tags"); }
        return n;
      });
      setAi({ busy: false, msg: s.notes ? `AI note: ${s.notes}` : "", filled });
    } catch {
      setAi({ busy: false, msg: "AI analysis failed. Please try again.", filled: [] });
    }
  }
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const setDetail = (k: keyof Form["details"], v: string) => setF((x) => ({ ...x, details: { ...x.details, [k]: v } }));

  const auto = deriveFacets({ name: f.name, details: f.details });
  const shownColors = f.colors ?? auto.colors;
  const shownOcc = f.occasions ?? auto.occasions;
  const autoFabric = FABRICS.find((x) => x.slug === auto.fabric)?.label;
  const price = Number(f.price) || 0;
  const mrp = Number(f.originalPrice) || null;
  const off = discountOf(price, mrp);

  function save() {
    if (uploading) return setStatus({ kind: "error", text: "Please wait for photos to finish uploading." });
    run(
      () => saveProduct({ ...f, images: f.images.map(toRef) }),
      (r) => {
        if (!product && r.data) router.replace(`/products/${r.data.id}?saved=1`);
        else router.refresh();
      },
    );
  }

  const toggleIn = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <section className="card space-y-4">
          <h2 className="section-title">Photos</h2>
          <PhotoGrid value={f.images} onChange={(v) => set("images", v)} onBusy={setUploading} />
          <p className="hint">Photos are resized automatically. The first photo is shown on the product card. Up to 12.</p>
          {aiEnabled && (
            <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm">
              <button type="button" className="btn-outline btn-sm" disabled={ai.busy || !f.images.length} onClick={analyze}>
                {ai.busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {ai.busy ? "Analyzing photo…" : "Analyze with AI"}
              </button>
              <p className="mt-1.5 text-xs text-violet-900/80">
                {ai.filled.length
                  ? `AI suggestion filled: ${[...new Set(ai.filled)].join(", ")}. Please check them – nothing is saved until you press Save.`
                  : "Suggests name, category, description, colours and tags from the first photo. Only empty fields are filled; prices are never guessed."}
              </p>
              {ai.msg && <p className="mt-1 text-xs text-maroon-700">{ai.msg}</p>}
            </div>
          )}
        </section>

        <section className="card space-y-4">
          <h2 className="section-title">Basic details</h2>
          <Field label="Product name" hint="Tip: add the colour after a dash, e.g. “Kanchipuram Silk Saree – Maroon & Gold”">
            {(id) => <input id={id} className="input" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={140} required />}
          </Field>
          <Field label="Category">
            {(id) => (
              <select id={id} className="input" value={f.category} onChange={(e) => set("category", e.target.value)}>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Selling price (₹)">
              {(id) => <input id={id} className="input" inputMode="numeric" value={f.price} onChange={(e) => set("price", e.target.value.replace(/[^\d]/g, ""))} required />}
            </Field>
            <Field label="MRP / original price (₹)" hint={off > 0 ? <span className="font-medium text-success">Shows {off}% off</span> : "Optional – shows a discount"}>
              {(id) => <input id={id} className="input" inputMode="numeric" value={f.originalPrice} onChange={(e) => set("originalPrice", e.target.value.replace(/[^\d]/g, ""))} />}
            </Field>
          </div>
          <Field label="Description">
            {(id) => <textarea id={id} className="input" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />}
          </Field>
        </section>

        <section className="card space-y-4">
          <h2 className="section-title">Product details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Fabric">{(id) => <input id={id} className="input" placeholder="e.g. Pure silk with zari" value={f.details.fabric} onChange={(e) => setDetail("fabric", e.target.value)} />}</Field>
            <Field label="Length / size">{(id) => <input id={id} className="input" placeholder="e.g. 5.5 m saree + 0.8 m blouse" value={f.details.length} onChange={(e) => setDetail("length", e.target.value)} />}</Field>
            <Field label="Occasion">{(id) => <input id={id} className="input" placeholder="e.g. Wedding, festive" value={f.details.occasion} onChange={(e) => setDetail("occasion", e.target.value)} />}</Field>
            <Field label="Care">{(id) => <input id={id} className="input" placeholder="e.g. Dry clean only" value={f.details.care} onChange={(e) => setDetail("care", e.target.value)} />}</Field>
          </div>
        </section>

        <section className="card space-y-4">
          <div>
            <h2 className="section-title">Shop filters</h2>
            <p className="text-xs text-muted">Worked out automatically from the name and details. Tap to correct.</p>
          </div>
          <Field label="Fabric filter">
            {(id) => (
              <select id={id} className="input" value={f.fabricType} onChange={(e) => set("fabricType", e.target.value)}>
                <option value="">Automatic{autoFabric ? ` (${autoFabric})` : " (none found)"}</option>
                {FABRICS.map((x) => <option key={x.slug} value={x.label}>{x.label}</option>)}
              </select>
            )}
          </Field>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="label !mb-0">Colours</span>
              {f.colors && <button type="button" className="text-xs text-maroon-700 underline" onClick={() => set("colors", null)}>Back to automatic</button>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COLORS.map((c) => (
                <button key={c.slug} type="button" className="pill" aria-pressed={shownColors.includes(c.slug)} onClick={() => set("colors", toggleIn(shownColors, c.slug))}>
                  <span className="size-3.5 rounded-full border border-black/10" style={{ background: c.swatch }} />
                  {c.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="label !mb-0">Occasions</span>
              {f.occasions && <button type="button" className="text-xs text-maroon-700 underline" onClick={() => set("occasions", null)}>Back to automatic</button>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {OCCASIONS.map((o) => (
                <button key={o.slug} type="button" className="pill" aria-pressed={shownOcc.includes(o.slug)} onClick={() => set("occasions", toggleIn(shownOcc, o.slug))}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-4">
        <section className="card space-y-3">
          <h2 className="section-title">Availability</h2>
          <div className="grid gap-1.5">
            {AVAILABILITY.map((a) => (
              <button key={a.value} type="button" className="pill !h-10 justify-center" aria-pressed={f.availability === a.value} onClick={() => set("availability", a.value)}>
                {a.label}
              </button>
            ))}
          </div>
        </section>
        <section className="card space-y-2">
          <h2 className="section-title">Show in</h2>
          {FLAGS.map((fl) => (
            <Toggle key={fl.key} label={fl.label} hint={FLAG_HINTS[fl.key]} checked={f[fl.key]} onChange={(v) => set(fl.key, v)} />
          ))}
          <TagEditor value={f.tags} onChange={(v) => set("tags", v)} presets={TAG_PRESETS} />
          <Field label="Display order (optional)" hint="1 = shown first in lists. Empty = automatic.">
            {(id) => <input id={id} className="input" inputMode="numeric" value={f.sortOrder} onChange={(e) => set("sortOrder", e.target.value.replace(/\D/g, "").slice(0, 4))} />}
          </Field>
        </section>
        {product && (
          <section className="card space-y-2 text-sm">
            <p className="text-muted">Code <b className="text-ink">{product.id}</b> · added {product.createdAt}</p>
            {storefrontUrl && (
              <a className="btn-outline btn-sm w-full" href={`${storefrontUrl}/product/${product.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" /> View on website
              </a>
            )}
            <button
              type="button"
              className="btn-danger btn-sm w-full"
              disabled={del.pending}
              onClick={() => {
                if (confirm(`Delete “${product.name}” and its photos? This cannot be undone.`))
                  del.run(() => deleteProducts([product.id]), () => router.replace("/products"));
              }}
            >
              <Trash2 className="size-4" /> {del.pending ? "Deleting…" : "Delete product"}
            </button>
            {del.status?.kind === "error" && <p className="text-xs text-maroon-600">{del.status.text}</p>}
          </section>
        )}
        <Link href="/products" className="block text-center text-sm text-muted underline">Back to products</Link>
      </aside>

      <SaveBar
        dirty={dirty}
        pending={pending}
        status={status}
        onSave={save}
        label={product ? "Save changes" : "Add product"}
        disabled={!f.name.trim() || !f.price || uploading || (!dirty && Boolean(product))}
      />
    </div>
  );
}
