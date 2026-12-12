"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { ChevronDown, CornerDownRight, Plus } from "lucide-react";
import { saveCategories } from "@/app/actions/website";
import { Field, ImageSlot, SaveBar, useSaver } from "@/components/form";
import { ItemHead, move, newKey, strip } from "@/components/list";
import { toRef, type ImageValue } from "@/lib/client/images";
import type { Category } from "@/lib/types";

type Col = { slug: string; name: string; tagline: string; description: string };
interface Item {
  key: string;
  ref: string;
  name: string;
  enabled: boolean;
  tagline: string;
  description: string;
  image: ImageValue | null;
  open?: boolean;
}
interface Top extends Item {
  children: Item[];
}

const toItem = (c: Category): Item => ({ key: newKey(), ref: c.slug, name: c.name, enabled: c.enabled !== false, tagline: c.tagline, description: c.description, image: c.image ? { src: c.image } : null });
const blank = (name: string): Item => {
  const key = newKey();
  return { key, ref: `new:${key}`, name, enabled: true, tagline: "", description: "", image: null, open: true };
};

export function CategoriesEditor({ categories, collections, affordable, counts }: { categories: Category[]; collections: Col[]; affordable: number; counts: Record<string, number> }) {
  const router = useRouter();
  const init = useMemo(() => {
    const sorted = [...categories].sort((a, b) => a.order - b.order);
    return {
      tops: sorted.filter((c) => !c.parent).map((t): Top => ({ ...toItem(t), children: sorted.filter((c) => c.parent === t.slug).map(toItem) })),
      cols: collections,
      limit: String(affordable),
    };
  }, [categories, collections, affordable]);
  const [tops, setTops] = useState(init.tops);
  const [cols, setCols] = useState(init.cols);
  const [limit, setLimit] = useState(init.limit);
  const [busy, setBusy] = useState(0);
  const onBusy = useCallback((b: boolean) => setBusy((c) => Math.max(0, c + (b ? 1 : -1))), []);
  const { pending, status, run } = useSaver();
  const clean = (t: Top[]) => strip(t.map(({ open: _o, children, ...x }) => (void _o, { ...x, children: children.map(({ open: _p, ...y }) => (void _p, y)) })));
  const dirty = clean(tops) !== clean(init.tops) || strip({ cols, limit }) !== strip({ cols: init.cols, limit: init.limit });
  const upCol = (i: number, p: Partial<Col>) => setCols((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const upTop = (i: number, p: Partial<Top>) => setTops((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const upKid = (i: number, k: number, p: Partial<Item>) => setTops((xs) => xs.map((x, j) => (j === i ? { ...x, children: x.children.map((y, m) => (m === k ? { ...y, ...p } : y)) } : x)));
  const productsIn = (it: Item) => counts[it.ref] ?? 0;

  function removeTop(i: number) {
    const t = tops[i];
    if (t.children.length) return alert(`“${t.name}” has sub-categories. Move or delete them first.`);
    if (productsIn(t)) return alert(`“${t.name}” has ${productsIn(t)} product(s). Move them to another category first (Products page → select → Change category).`);
    if (confirm(`Delete the category “${t.name}”?`) && confirm(`Are you really sure? “${t.name}” will be deleted when you save. This cannot be undone.`)) setTops((xs) => xs.filter((_, j) => j !== i));
  }
  function removeKid(i: number, k: number) {
    const c = tops[i].children[k];
    if (productsIn(c)) return alert(`“${c.name}” has ${productsIn(c)} product(s). Move them to another category first.`);
    if (confirm(`Delete the sub-category “${c.name}”?`) && confirm(`Are you really sure? “${c.name}” will be deleted when you save. This cannot be undone.`)) setTops((xs) => xs.map((x, j) => (j === i ? { ...x, children: x.children.filter((_, m) => m !== k) } : x)));
  }
  function moveKidTo(i: number, k: number, toRef: string) {
    setTops((xs) => {
      const kid = xs[i].children[k];
      const without = xs.map((x, j) => (j === i ? { ...x, children: x.children.filter((_, m) => m !== k) } : x));
      if (toRef === "") return [...without, { ...kid, children: [] }];
      return without.map((x) => (x.ref === toRef ? { ...x, children: [...x.children, kid] } : x));
    });
  }

  function save() {
    const flat = tops.flatMap((t) => [
      { ...t, parent: null as string | null },
      ...t.children.map((c) => ({ ...c, parent: t.ref })),
    ]);
    run(
      () =>
        saveCategories({
          categories: flat.map((c) => ({ ref: c.ref, name: c.name, parent: c.parent, enabled: c.enabled, tagline: c.tagline, description: c.description, image: c.image ? toRef(c.image) : null })),
          collections: cols,
          affordablePriceLimit: limit,
        }),
      () => router.refresh(),
    );
  }

  const details = (it: Item, set: (p: Partial<Item>) => void) => (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 border-t border-cream-200 pt-3 sm:grid-cols-[8rem_1fr]">
      <ImageSlot label="Photo" value={it.image} onChange={(v) => set({ image: v })} opts={{ width: 900, height: 1200, focusY: 0.25 }} aspect="aspect-[3/4]" removable onBusy={onBusy} />
      <div className="min-w-0 space-y-2.5">
        <Field label="Name" hint={it.ref.startsWith("new:") ? "The web address is made from this name when you save." : undefined}>{(id) => <input id={id} className="input" maxLength={40} placeholder="e.g. Girls Frocks" autoFocus={!it.name && it.ref.startsWith("new:")} value={it.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
        <Field label="Short line">{(id) => <input id={id} className="input" value={it.tagline} onChange={(e) => set({ tagline: e.target.value })} />}</Field>
        <Field label="Description">{(id) => <textarea id={id} className="input !min-h-20" rows={3} value={it.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
      </div>
    </div>
  );
  const title = (it: Item, set: (p: Partial<Item>) => void, n: number) => (
    <button type="button" className="flex min-w-0 items-center gap-2 text-left" onClick={() => set({ open: !it.open })} aria-expanded={!!it.open}>
      <ChevronDown className={`size-4 shrink-0 transition ${it.open ? "" : "-rotate-90"}`} />
      <span className="min-w-0 break-words">{it.name || "New category"}</span>
      <span className="shrink-0 text-xs font-normal text-muted">{n} products</span>
    </button>
  );

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="section-title">Categories</h2>
            <p className="text-xs text-muted">Main categories and their sub-categories. A product in “Silk Sarees” also shows under “Sarees”. Hidden categories (and their products) are not shown on the website.</p>
          </div>
          <button type="button" className="btn-outline btn-sm" onClick={() => setTops((xs) => [...xs, { ...blank(""), children: [] }])}><Plus className="size-4" /> Main category</button>
        </div>
        <div className="space-y-3">
          {tops.map((t, i) => {
            const total = productsIn(t) + t.children.reduce((s, c) => s + productsIn(c), 0);
            return (
              <div key={t.key} className={`card ${t.enabled ? "" : "bg-cream-50"}`}>
                <ItemHead title={title(t, (p) => upTop(i, p), total)} i={i} count={tops.length} onMove={(to) => setTops((xs) => move(xs, i, to))} enabled={t.enabled} onToggle={(enabled) => upTop(i, { enabled })} onDelete={() => removeTop(i)} />
                {t.open && details(t, (p) => upTop(i, p))}
                <ul className="mt-3 space-y-2 pl-3 sm:pl-6">
                  {t.children.map((c, k) => (
                    <li key={c.key} className={`rounded-xl border border-cream-200 p-3 ${c.enabled ? "bg-white" : "bg-cream-50"}`}>
                      <ItemHead
                        title={<span className="flex min-w-0 items-center gap-1"><CornerDownRight className="size-4 shrink-0 text-gold-600" />{title(c, (p) => upKid(i, k, p), productsIn(c))}</span>}
                        i={k}
                        count={t.children.length}
                        onMove={(to) => upTop(i, { children: move(t.children, k, to) })}
                        enabled={c.enabled}
                        onToggle={(enabled) => upKid(i, k, { enabled })}
                        onDelete={() => removeKid(i, k)}
                      />
                      {c.open && (
                        <>
                          {details(c, (p) => upKid(i, k, p))}
                          <label className="mt-3 flex items-center gap-2 text-xs text-muted">
                            Inside:
                            <select className="input !h-8 w-auto !text-xs" value={t.ref} onChange={(e) => moveKidTo(i, k, e.target.value)}>
                              {tops.map((x) => <option key={x.key} value={x.ref}>{x.name}</option>)}
                              <option value="">— make it a main category</option>
                            </select>
                          </label>
                        </>
                      )}
                    </li>
                  ))}
                  <li>
                    <button type="button" className="text-xs font-medium text-maroon-700 hover:underline" onClick={() => upTop(i, { children: [...t.children, blank("")] })}>
                      + Add sub-category to {t.name || "this category"}
                    </button>
                  </li>
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="section-title">Collections</h2>
          <p className="text-xs text-muted">Products appear automatically: New Arrivals, Trending and Best Sellers come from the ticks on each product.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {cols.map((c, i) => (
            <div key={c.slug} className="card space-y-2.5">
              <Field label="Name">{(id) => <input id={id} className="input" value={c.name} onChange={(e) => upCol(i, { name: e.target.value })} />}</Field>
              <Field label="Short line">{(id) => <input id={id} className="input" value={c.tagline} onChange={(e) => upCol(i, { tagline: e.target.value })} />}</Field>
              <Field label="Description">{(id) => <textarea id={id} className="input !min-h-20" rows={3} value={c.description} onChange={(e) => upCol(i, { description: e.target.value })} />}</Field>
              {c.slug === "affordable" && (
                <Field label="Price limit (₹)" hint="Products at or below this price are in this collection">
                  {(id) => <input id={id} className="input" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} />}
                </Field>
              )}
            </div>
          ))}
        </div>
      </section>

      <SaveBar dirty={dirty} pending={pending} status={status} onSave={save} disabled={!dirty || busy > 0} />
    </div>
  );
}
