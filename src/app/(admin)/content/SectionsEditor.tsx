"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { ChevronDown, ExternalLink, Plus, Trash2 } from "lucide-react";
import { saveSections, type SectionInput } from "@/app/actions/website";
import { Field, ImageSlot, SaveBar, useSaver } from "@/components/form";
import { ItemHead, move, newKey, strip, useDragList } from "@/components/list";
import { LinkPicker, type PageOption } from "@/components/LinkPicker";
import { toRef, type ImageValue } from "@/lib/client/images";
import type { HomeSection, SectionType } from "@/lib/types";

const INFO: Record<SectionType, { name: string; about: string; edit?: { href: string; label: string } }> = {
  hero: { name: "Top banners", about: "Sliding photo banners", edit: { href: "/banners", label: "Edit banners" } },
  categories: { name: "Category bar", about: "Big tabs + round category icons" },
  offers: { name: "Offer tiles", about: "“50% OFF” tiles", edit: { href: "/offers", label: "Edit offers" } },
  featured: { name: "Featured collections", about: "Large photo cards" },
  products: { name: "Product row", about: "A sliding row of products" },
  promotions: { name: "Special offers banners", about: "Wide offer banners", edit: { href: "/offers", label: "Edit offers" } },
  affordable: { name: "Affordable collection", about: "Banner + products under the price limit" },
  about: { name: "About us", about: "Your story" },
  testimonials: { name: "Customer reviews", about: "Only real reviews – hidden until you add some" },
  contact: { name: "WhatsApp / contact", about: "How to order on WhatsApp" },
};

interface Card { key: string; title: string; subtitle: string; href: string; image: ImageValue | null }
interface Row extends Omit<HomeSection, "cards" | "image"> { key: string; cards?: Card[]; open?: boolean; photo?: ImageValue | null }

export interface Opt { value: string; label: string }

export function SectionsEditor({
  sections: s0,
  pages,
  categories,
  collections,
  products,
  tags,
  storefrontUrl,
}: {
  sections: HomeSection[];
  pages: PageOption[];
  categories: Opt[];
  collections: Opt[];
  products: { id: string; name: string }[];
  tags: string[];
  storefrontUrl: string;
}) {
  const router = useRouter();
  const init = useMemo(
    () =>
      s0.map(({ image, ...s }): Row => ({
        ...s,
        key: newKey(),
        cards: s.cards?.map((c) => ({ ...c, key: newKey(), image: { src: c.image } })),
        ...(s.type === "affordable" ? { photo: image ? { src: image } : null } : {}),
      })),
    [s0],
  );
  const [rows, setRows] = useState<Row[]>(init);
  const [dragging, setDragging] = useState<number | null>(null);
  const [busyCount, setBusyCount] = useState(0);
  const onBusy = useCallback((b: boolean) => setBusyCount((c) => Math.max(0, c + (b ? 1 : -1))), []);
  const { pending, status, run, setStatus } = useSaver();
  const clean = (r: Row[]) => strip(r.map(({ open: _o, ...x }) => (void _o, x)));
  const dirty = clean(rows) !== clean(init);
  const up = (i: number, p: Partial<Row>) => setRows((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const drag = useDragList((a, b) => setRows((xs) => move(xs, a, b)), dragging, setDragging);

  function addRow() {
    setRows((xs) => [
      ...xs,
      { key: newKey(), id: "", type: "products", enabled: false, open: true, eyebrow: "", title: "New product row", text: "", background: "plain", source: { collection: null, category: null, tag: null, productIds: [] }, limit: 8, link: "" },
    ]);
  }

  function save() {
    if (busyCount) return setStatus({ kind: "error", text: "Please wait for photos to finish uploading." });
    for (const r of rows) if (r.cards?.some((c) => !c.image)) return setStatus({ kind: "error", text: "Every featured card needs a photo." });
    run(
      () =>
        saveSections(
          rows.map(({ key: _k, open: _o, cards, photo, ...s }): SectionInput => {
            void _k;
            void _o;
            return {
              ...s,
              ...(cards ? { cards: cards.map((c) => ({ title: c.title, subtitle: c.subtitle, href: c.href, image: toRef(c.image!) })) } : {}),
              ...(s.type === "affordable" ? { image: photo ? toRef(photo) : null } : {}),
            };
          }),
        ),
      () => router.refresh(),
    );
  }

  const shown = rows.filter((r) => r.enabled).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {shown} of {rows.length} sections shown. Drag ⠿ or use the arrows to change the order of the home page.
        </p>
        <div className="flex gap-2">
          {storefrontUrl && <a className="btn-outline btn-sm" href={storefrontUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Preview website</a>}
          <button type="button" className="btn-outline btn-sm" onClick={addRow}><Plus className="size-4" /> Add product row</button>
        </div>
      </div>

      <ol className="space-y-2.5">
        {rows.map((r, i) => {
          const info = INFO[r.type];
          return (
            <li key={r.key} {...drag.item(i)} className={`card !p-3 ${drag.item(i).className} ${r.enabled ? "" : "bg-cream-50"}`}>
              <ItemHead
                title={
                  <button type="button" className="flex min-w-0 items-center gap-2 text-left" onClick={() => up(i, { open: !r.open })} aria-expanded={!!r.open}>
                    <ChevronDown className={`size-4 shrink-0 transition ${r.open ? "" : "-rotate-90"}`} />
                    <span className="min-w-0">
                      <span className="block truncate">{r.title && r.type !== "hero" && r.type !== "offers" ? r.title : info.name}</span>
                      <span className="block truncate text-xs font-normal text-muted">{info.name} · {info.about}</span>
                    </span>
                  </button>
                }
                i={i}
                count={rows.length}
                drag={drag}
                onMove={(to) => setRows((xs) => move(xs, i, to))}
                enabled={r.enabled}
                onToggle={(enabled) => up(i, { enabled })}
                onDelete={r.type === "products" ? () => confirm(`Delete the section “${r.title}”?`) && setRows((xs) => xs.filter((_, j) => j !== i)) : undefined}
              />
              {r.open && (
                <div className="space-y-4 border-t border-cream-200 pt-4">
                  <SectionFields
                    r={r}
                    onChange={(p) => up(i, p)}
                    pages={pages}
                    categories={categories}
                    collections={collections}
                    products={products}
                    tags={tags}
                    onBusy={onBusy}
                  />
                  <div className="flex flex-wrap gap-2">
                    {info.edit && <Link className="btn-outline btn-sm" href={info.edit.href}>{info.edit.label} →</Link>}
                    {storefrontUrl && r.id && (
                      <a className="btn-outline btn-sm" href={`${storefrontUrl}/#section-${r.id}`} target="_blank" rel="noreferrer">
                        <ExternalLink className="size-4" /> See on website
                      </a>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <SaveBar dirty={dirty} pending={pending} status={status} onSave={save} disabled={!dirty || busyCount > 0} />
    </div>
  );
}

function SectionFields({
  r,
  onChange,
  pages,
  categories,
  collections,
  products,
  tags,
  onBusy,
}: {
  r: Row;
  onChange: (p: Partial<Row>) => void;
  pages: PageOption[];
  categories: Opt[];
  collections: Opt[];
  products: { id: string; name: string }[];
  tags: string[];
  onBusy: (b: boolean) => void;
}) {
  const headings = r.type !== "hero" && r.type !== "offers" && r.type !== "categories";
  const textual = ["about", "contact", "affordable"].includes(r.type);
  return (
    <>
      {headings && (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Small heading" hint="The little gold line above the title">
            {(id) => <input id={id} className="input" value={r.eyebrow} onChange={(e) => onChange({ eyebrow: e.target.value })} />}
          </Field>
          <Field label="Title" hint={textual ? "Leave empty to use the standard title" : undefined}>
            {(id) => <input id={id} className="input" value={r.title} onChange={(e) => onChange({ title: e.target.value })} />}
          </Field>
          {textual && (
            <Field label="Text" className="md:col-span-2" hint="Leave empty to use the standard text">
              {(id) => <textarea id={id} className="input" rows={3} value={r.text} onChange={(e) => onChange({ text: e.target.value })} />}
            </Field>
          )}
          <Field label="Background">
            {(id) => (
              <select id={id} className="input" value={r.background} onChange={(e) => onChange({ background: e.target.value as Row["background"] })}>
                <option value="plain">Plain</option>
                <option value="tinted">Soft cream band</option>
              </select>
            )}
          </Field>
        </div>
      )}

      {r.type === "affordable" && (
        <div className="max-w-md space-y-1">
          <ImageSlot label="Photo" value={r.photo ?? null} onChange={(v) => onChange({ photo: v })} opts={{ width: 1200, height: 934, focusY: 0.5 }} aspect="aspect-[9/7]" removable onBusy={onBusy} />
          <p className="hint !mt-0">{r.photo ? "Tap the photo to change it, or ✕ to go back to the standard picture." : "Showing the standard picture (stacked fabrics). Tap to add your own photo."} A wide photo works best; it is resized automatically.</p>
        </div>
      )}

      {r.type === "categories" && (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Look">
            {(id) => (
              <select id={id} className="input" value={r.style ?? "strip"} onChange={(e) => onChange({ style: e.target.value as Row["style"] })}>
                <option value="strip">App style – big tabs + round icons</option>
                <option value="arches">Arched photo cards</option>
              </select>
            )}
          </Field>
          {(r.style ?? "strip") === "strip" && (
            <div className="space-y-2 md:col-span-2">
              <span className="label">Big tabs (the 4 boxes at the top)</span>
              <p className="hint !mt-0">Pick the category each tab opens. Type a short name to show on the tab, or leave it empty to use the category name.</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="space-y-1 rounded-xl border border-cream-300 p-2">
                  <span className="block text-xs text-muted">Tab 1 – opens all products</span>
                  <input className="input !h-10" maxLength={20} placeholder="All" aria-label="Tab 1 name" value={r.allLabel ?? ""} onChange={(e) => onChange({ allLabel: e.target.value })} />
                </div>
                {[0, 1, 2].map((n) => (
                  <div key={n} className="space-y-1 rounded-xl border border-cream-300 p-2">
                    <select
                      className="input !h-10"
                      aria-label={`Tab ${n + 2} category`}
                      value={r.tabs?.[n] ?? ""}
                      onChange={(e) => {
                        const tabs = [0, 1, 2].map((i) => r.tabs?.[i] ?? "");
                        const labels = [0, 1, 2].map((i) => r.tabLabels?.[i] ?? "");
                        tabs[n] = e.target.value;
                        if (!e.target.value) labels[n] = "";
                        const keep = tabs.map((t, i) => ({ t, l: labels[i] })).filter((x) => x.t);
                        onChange({ tabs: keep.map((x) => x.t), tabLabels: keep.map((x) => x.l) });
                      }}
                    >
                      <option value="">— no tab —</option>
                      {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                    <input
                      className="input !h-10"
                      maxLength={20}
                      disabled={!r.tabs?.[n]}
                      aria-label={`Tab ${n + 2} name`}
                      placeholder={categories.find((c) => c.value === r.tabs?.[n])?.label.split(" › ").pop()?.replace(/(['’]s)? Fashion$/i, "") ?? "Name on tab"}
                      value={r.tabLabels?.[n] ?? ""}
                      onChange={(e) => {
                        const labels = (r.tabs ?? []).map((_, i) => r.tabLabels?.[i] ?? "");
                        labels[n] = e.target.value;
                        onChange({ tabLabels: labels });
                      }}
                    />
                  </div>
                ))}
              </div>
              <p className="hint">The round icons below the tabs show every sub-category – change their names and photos on the <a className="underline" href="/categories">Categories</a> page.</p>
            </div>
          )}
        </div>
      )}

      {r.type === "products" && r.source && (
        <ProductSourceFields r={r} onChange={onChange} pages={pages} categories={categories} collections={collections} products={products} tags={tags} />
      )}

      {r.type === "featured" && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="label !mb-0">Cards</span>
            {(r.cards?.length ?? 0) < 6 && (
              <button type="button" className="btn-outline btn-sm" onClick={() => onChange({ cards: [...(r.cards ?? []), { key: newKey(), title: "New collection", subtitle: "", href: "/shop", image: null }] })}>
                <Plus className="size-4" /> Add card
              </button>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {(r.cards ?? []).map((c, j) => {
              const set = (p: Partial<Card>) => onChange({ cards: r.cards!.map((x, k) => (k === j ? { ...x, ...p } : x)) });
              return (
                <div key={c.key} className="space-y-2 rounded-xl border border-cream-200 p-3">
                  <ItemHead title={`Card ${j + 1}`} i={j} count={r.cards!.length} onMove={(to) => onChange({ cards: move(r.cards!, j, to) })} onDelete={() => onChange({ cards: r.cards!.filter((_, k) => k !== j) })} />
                  <ImageSlot label="Photo" value={c.image} onChange={(v) => set({ image: v })} opts={{ width: 960, height: 1200, focusY: 0.3 }} aspect="aspect-[4/5]" onBusy={onBusy} />
                  <Field label="Title">{(id) => <input id={id} className="input" value={c.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
                  <Field label="Small text">{(id) => <input id={id} className="input" value={c.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />}</Field>
                  <Field label="Opens">{(id) => <LinkPicker id={id} value={c.href} onChange={(v) => set({ href: v })} pages={pages} />}</Field>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {r.type === "testimonials" && (
        <div className="space-y-2">
          <p className="hint !mt-0">Please add only real words from real customers (with their permission). The section stays hidden while the list is empty.</p>
          {(r.items ?? []).map((t, j) => {
            const set = (p: Partial<typeof t>) => onChange({ items: r.items!.map((x, k) => (k === j ? { ...x, ...p } : x)) });
            return (
              <div key={j} className="grid gap-2 rounded-xl border border-cream-200 p-3 md:grid-cols-[1fr_1fr_auto]">
                <input className="input" placeholder="Customer name" value={t.name} onChange={(e) => set({ name: e.target.value })} />
                <input className="input" placeholder="Place (optional)" value={t.place} onChange={(e) => set({ place: e.target.value })} />
                <button type="button" className="icon-btn text-maroon-600" aria-label="Remove review" onClick={() => onChange({ items: r.items!.filter((_, k) => k !== j) })}><Trash2 className="size-4" /></button>
                <textarea className="input md:col-span-3" rows={2} placeholder="What they said" value={t.text} onChange={(e) => set({ text: e.target.value })} />
              </div>
            );
          })}
          <button type="button" className="btn-outline btn-sm" onClick={() => onChange({ items: [...(r.items ?? []), { name: "", place: "", text: "" }] })}>
            <Plus className="size-4" /> Add review
          </button>
        </div>
      )}
    </>
  );
}

function ProductSourceFields({
  r,
  onChange,
  pages,
  categories,
  collections,
  products,
  tags,
}: {
  r: Row;
  onChange: (p: Partial<Row>) => void;
  pages: PageOption[];
  categories: Opt[];
  collections: Opt[];
  products: { id: string; name: string }[];
  tags: string[];
}) {
  const src = r.source!;
  const mode = src.productIds.length ? "pick" : "auto";
  const [q, setQ] = useState("");
  const setSrc = (p: Partial<typeof src>) => onChange({ source: { ...src, ...p } });
  const list = products.filter((p) => !q || `${p.name} ${p.id}`.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  return (
    <div className="space-y-3 rounded-xl bg-cream-50 p-3">
      <div className="flex gap-2">
        <button type="button" className={mode === "auto" ? "btn btn-sm" : "btn-outline btn-sm"} onClick={() => setSrc({ productIds: [] })}>Automatic</button>
        <button type="button" className={mode === "pick" ? "btn btn-sm" : "btn-outline btn-sm"} onClick={() => mode === "auto" && products[0] && setSrc({ productIds: [products[0].id] })}>Choose products</button>
      </div>
      {mode === "auto" ? (
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="From collection">
            {(id) => (
              <select id={id} className="input" value={src.collection ?? ""} onChange={(e) => setSrc({ collection: e.target.value || null })}>
                <option value="">All products</option>
                {collections.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            )}
          </Field>
          <Field label="Only category" hint="Includes its sub-categories">
            {(id) => (
              <select id={id} className="input" value={src.category ?? ""} onChange={(e) => setSrc({ category: e.target.value || null })}>
                <option value="">Any category</option>
                {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            )}
          </Field>
          <Field label="Only with tag">
            {(id) => (
              <select id={id} className="input" value={src.tag ?? ""} onChange={(e) => setSrc({ tag: e.target.value || null })}>
                <option value="">Any</option>
                {tags.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
          </Field>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted">{src.productIds.length} chosen – shown in the order you tick them.</p>
          <input className="input" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="max-h-60 space-y-0.5 overflow-y-auto rounded-xl border border-cream-200 bg-white p-1.5">
            {list.map((p) => {
              const on = src.productIds.includes(p.id);
              return (
                <li key={p.id}>
                  <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-cream-50">
                    <input type="checkbox" className="size-4 accent-maroon-700" checked={on} onChange={() => setSrc({ productIds: on ? src.productIds.filter((x) => x !== p.id) : [...src.productIds, p.id] })} />
                    <span className="truncate">{p.name}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted">{p.id}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="How many products (max)">
          {(id) => <input id={id} className="input" inputMode="numeric" value={String(r.limit ?? 8)} onChange={(e) => onChange({ limit: Number(e.target.value.replace(/\D/g, "").slice(0, 2)) || 0 })} />}
        </Field>
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-maroon-700" checked={Boolean(r.link)} onChange={(e) => onChange({ link: e.target.checked ? "/shop" : "" })} />
            Show a “View all” link
          </label>
          {r.link ? <LinkPicker value={r.link} onChange={(link) => onChange({ link })} pages={pages} /> : null}
        </div>
      </div>
    </div>
  );
}
