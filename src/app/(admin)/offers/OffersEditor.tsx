"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import { ExternalLink, TriangleAlert } from "lucide-react";
import { deleteExpiredPromotions, savePromotions } from "@/app/actions/website";
import { Field, ImageSlot, SaveBar, Toggle, useSaver } from "@/components/form";
import { Block, DateRange, ItemHead, Pill, move, newKey, scheduleLabel, strip } from "@/components/list";
import { LinkPicker, type PageOption } from "@/components/LinkPicker";
import { toast } from "@/components/toast";
import { toRef, type ImageValue } from "@/lib/client/images";
import { PLACEMENTS, type Promotion } from "@/lib/types";

interface Offer extends Omit<Promotion, "image" | "discount"> {
  key: string;
  discount: string;
  image: ImageValue | null;
  open?: boolean;
}
export interface OfferProduct { id: string; name: string; path: string[]; price: number; mrp: number | null; soldOut: boolean }

const off = (p: OfferProduct) => (p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0);

function matches(o: Offer, products: OfferProduct[]) {
  const t = o.target;
  const minDisc = t.minDiscount ?? (o.discount ? Number(o.discount) : null);
  return products.filter(
    (p) =>
      !p.soldOut &&
      (!(t.productIds.length || t.categories.length) || t.productIds.includes(p.id) || t.categories.some((c) => p.path.includes(c))) &&
      (!minDisc || off(p) >= minDisc) &&
      (!t.maxPrice || p.price <= t.maxPrice),
  );
}

export function OffersEditor({
  promotions: p0,
  categories,
  products,
  pages,
  today,
  storefrontUrl,
}: {
  promotions: Promotion[];
  categories: { value: string; label: string }[];
  products: OfferProduct[];
  pages: PageOption[];
  today: string;
  storefrontUrl: string;
}) {
  const router = useRouter();
  const init = useMemo(() => p0.map((p): Offer => ({ ...p, key: newKey(), discount: p.discount == null ? "" : String(p.discount), image: p.image ? { src: p.image } : null })), [p0]);
  const [list, setList] = useState(init);
  const [busyCount, setBusyCount] = useState(0);
  const onBusy = useCallback((b: boolean) => setBusyCount((c) => Math.max(0, c + (b ? 1 : -1))), []);
  const { pending, status, run, setStatus } = useSaver();
  const [cleaning, startClean] = useTransition();
  const clean = (x: Offer[]) => strip(x.map(({ open: _o, ...r }) => (void _o, r)));
  const dirty = clean(list) !== clean(init);
  const up = (i: number, p: Partial<Offer>) => setList((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const upT = (i: number, p: Partial<Offer["target"]>) => setList((xs) => xs.map((x, j) => (j === i ? { ...x, target: { ...x.target, ...p } } : x)));
  const expired = list.filter((o) => o.end && o.end < today).length;

  function add() {
    setList((xs) => [
      { key: newKey(), id: "", enabled: false, open: true, title: "Sarees", subtitle: "", discount: "20", image: null, target: { categories: [], productIds: [], minDiscount: null, maxPrice: null }, placements: ["tiles"], start: today, end: null, hideWhenExpired: true },
      ...xs,
    ]);
  }

  function save() {
    if (busyCount) return setStatus({ kind: "error", text: "Please wait for photos to finish uploading." });
    run(
      () =>
        savePromotions(
          list.map(({ key: _k, open: _o, ...o }) => {
            void _k;
            void _o;
            return { ...o, discount: o.discount ? Number(o.discount) : null, image: o.image ? toRef(o.image) : null };
          }),
        ),
      () => router.refresh(),
    );
  }

  return (
    <div className="space-y-6">
      <Block
        title={`Offers (${list.length})`}
        sub="Each offer has its own page listing the matching products, and can appear in several places on the website."
        addLabel="New offer"
        onAdd={list.length < 30 ? add : undefined}
        actions={
          expired > 0 && !dirty ? (
            <button
              type="button"
              className="btn-outline btn-sm"
              disabled={cleaning}
              onClick={() =>
                confirm(`Delete ${expired} expired offer(s)? This cannot be undone.`) &&
                startClean(async () => {
                  const r = await deleteExpiredPromotions();
                  if (r.ok) { toast(r.message); router.refresh(); } else setStatus({ kind: "error", text: r.error });
                })
              }
            >
              Delete {expired} expired
            </button>
          ) : null
        }
      >
        <div className="space-y-3">
          {list.map((o, i) => {
            const sch = scheduleLabel(o.start, o.end, today);
            const found = matches(o, products);
            return (
              <div key={o.key} className={`card ${o.enabled ? "" : "bg-cream-50"}`}>
                <ItemHead
                  title={<button type="button" className="truncate text-left" onClick={() => up(i, { open: !o.open })}>{o.discount ? `${o.discount}% OFF · ` : ""}{o.title || "Offer"}</button>}
                  i={i}
                  count={list.length}
                  onMove={(to) => setList((xs) => move(xs, i, to))}
                  enabled={o.enabled}
                  onToggle={(enabled) => up(i, { enabled })}
                  badge={sch && <Pill tone={sch.tone}>{sch.text}</Pill>}
                  onDelete={() => confirm(`Delete the offer “${o.title}”?`) && setList((xs) => xs.filter((_, j) => j !== i))}
                />
                <p className="-mt-2 mb-2 text-xs text-muted">
                  {found.length} product(s) · {o.placements.length ? o.placements.map((p) => PLACEMENTS.find((x) => x.value === p)?.label.split(" (")[0].split(" –")[0]).join(", ") : "not placed anywhere yet"}
                  {!o.open && <> · <button type="button" className="underline" onClick={() => up(i, { open: true })}>Edit</button></>}
                </p>
                {o.open && (
                  <div className="grid gap-5 border-t border-cream-200 pt-4 lg:grid-cols-[18rem_1fr]">
                    <div className="space-y-3">
                      <div className="bg-velvet rounded-2xl px-4 py-4 text-center">
                        <p className="font-serif text-3xl font-bold text-gold-300">{o.discount ? `${o.discount}% OFF` : o.title || "—"}</p>
                        {o.discount && <p className="font-serif text-lg text-cream-100">{o.title}</p>}
                        {o.subtitle && <p className="text-xs text-cream-100/80">{o.subtitle}</p>}
                        <span className="mt-2 inline-block rounded-full bg-gold-300 px-3 py-0.5 text-xs font-semibold text-maroon-900">Shop now</span>
                      </div>
                      <ImageSlot label="Photo for wide banners (optional)" value={o.image} onChange={(v) => up(i, { image: v })} opts={{ width: 1200, height: 800 }} aspect="aspect-[3/2]" onBusy={onBusy} />
                      {o.image && <button type="button" className="text-xs text-maroon-700 underline" onClick={() => up(i, { image: null })}>Remove photo</button>}
                      {storefrontUrl && o.id && <a className="btn-outline btn-sm" href={`${storefrontUrl}/offers/${o.id}`} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Open offer page</a>}
                    </div>
                    <div className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="Discount %" hint="Empty = no % badge">
                          {(id) => <input id={id} className="input" inputMode="numeric" value={o.discount} onChange={(e) => up(i, { discount: e.target.value.replace(/\D/g, "").slice(0, 2) })} />}
                        </Field>
                        <Field label="Title">{(id) => <input id={id} className="input" maxLength={50} value={o.title} onChange={(e) => up(i, { title: e.target.value })} />}</Field>
                        <Field label="Small text">{(id) => <input id={id} className="input" maxLength={80} placeholder="Flat 50% off & more" value={o.subtitle} onChange={(e) => up(i, { subtitle: e.target.value })} />}</Field>
                      </div>

                      <fieldset className="space-y-2">
                        <legend className="label">Which products</legend>
                        <div className="flex flex-wrap gap-1.5">
                          {categories.map((c) => {
                            const on = o.target.categories.includes(c.value);
                            return (
                              <button key={c.value} type="button" aria-pressed={on} onClick={() => upT(i, { categories: on ? o.target.categories.filter((x) => x !== c.value) : [...o.target.categories, c.value] })} className={`h-8 rounded-full border px-3 text-xs ${on ? "border-maroon-700 bg-maroon-700 text-white" : "border-cream-300 bg-white"}`}>
                                {c.label}
                              </button>
                            );
                          })}
                        </div>
                        <p className="hint !mt-0">{o.target.categories.length ? "Products in the chosen categories (and their sub-categories)." : "No category chosen = all categories."}</p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Only products really discounted at least %" hint={o.discount && o.target.minDiscount == null ? `Automatically ${o.discount}% – so the badge is always true` : "From each product's price and MRP"}>
                            {(id) => <input id={id} className="input" inputMode="numeric" placeholder={o.discount || ""} value={o.target.minDiscount ?? ""} onChange={(e) => upT(i, { minDiscount: e.target.value ? Number(e.target.value.replace(/\D/g, "").slice(0, 2)) : null })} />}
                          </Field>
                          <Field label="Only products up to ₹ (optional)">
                            {(id) => <input id={id} className="input" inputMode="numeric" value={o.target.maxPrice ?? ""} onChange={(e) => upT(i, { maxPrice: e.target.value ? Number(e.target.value.replace(/\D/g, "")) : null })} />}
                          </Field>
                        </div>
                        <ProductPicker chosen={o.target.productIds} products={products} onChange={(productIds) => upT(i, { productIds })} />
                        <p className={`flex items-center gap-1.5 text-sm ${found.length ? "text-green-800" : "text-maroon-700"}`}>
                          {!found.length && <TriangleAlert className="size-4" />}
                          {found.length ? `${found.length} product(s) match this offer.` : "No product matches yet – set MRPs on the Prices page, or change the filters."}
                        </p>
                      </fieldset>

                      <fieldset>
                        <legend className="label">Show it in</legend>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {PLACEMENTS.map((pl) => (
                            <label key={pl.value} className="flex items-center gap-2 rounded-lg border border-cream-200 px-3 py-2 text-sm has-[:checked]:border-gold-500 has-[:checked]:bg-gold-200/30">
                              <input type="checkbox" className="size-4 accent-maroon-700" checked={o.placements.includes(pl.value)} onChange={(e) => up(i, { placements: e.target.checked ? [...o.placements, pl.value] : o.placements.filter((x) => x !== pl.value) })} />
                              {pl.label}
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      <DateRange start={o.start} end={o.end} onChange={(d) => up(i, d)} />
                      <Toggle label="Hide automatically after the end date" hint="Recommended. Turn off only if you want it to stay visible." checked={o.hideWhenExpired} onChange={(hideWhenExpired) => up(i, { hideWhenExpired })} />
                      <div>
                        <label className="mb-2 flex items-center gap-2 text-sm">
                          <input type="checkbox" className="size-4 accent-maroon-700" checked={Boolean(o.link)} onChange={(e) => up(i, { link: e.target.checked ? "/shop" : undefined })} />
                          Open a different page instead of the offer page
                        </label>
                        {o.link && <LinkPicker value={o.link} onChange={(link) => up(i, { link })} pages={pages} />}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {!list.length && <p className="card text-sm text-muted">No offers yet.</p>}
        </div>
      </Block>
      <SaveBar dirty={dirty} pending={pending} status={status} onSave={save} disabled={!dirty || busyCount > 0} />
    </div>
  );
}

function ProductPicker({ chosen, products, onChange }: { chosen: string[]; products: OfferProduct[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(chosen.length > 0);
  const [q, setQ] = useState("");
  if (!open) return <button type="button" className="text-xs text-maroon-700 underline" onClick={() => setOpen(true)}>Also add individual products…</button>;
  const list = products.filter((p) => !q || `${p.name} ${p.id}`.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
  return (
    <div className="space-y-1.5 rounded-xl bg-cream-50 p-2">
      <div className="flex items-center gap-2">
        <input className="input" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="shrink-0 text-xs text-muted">{chosen.length} chosen</span>
      </div>
      <ul className="max-h-48 overflow-y-auto rounded-lg bg-white p-1">
        {list.map((p) => {
          const on = chosen.includes(p.id);
          return (
            <li key={p.id}>
              <label className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-cream-50">
                <input type="checkbox" className="size-4 accent-maroon-700" checked={on} onChange={() => onChange(on ? chosen.filter((x) => x !== p.id) : [...chosen, p.id])} />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto shrink-0 text-xs text-muted">{off(p) ? `${off(p)}% off` : ""}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
