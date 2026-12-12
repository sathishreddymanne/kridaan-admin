"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangle, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import { addCategory, deleteCategory } from "@/app/actions/categories";
import { toast } from "@/components/toast";

export type CategoryOption = { slug: string; name: string; parent?: string | null };

/**
 * Category dropdown for the product form, with "+ New category" and "Delete a category"
 * right next to it. Deleting asks twice; the server refuses while products still use it.
 */
export function CategoryPicker({
  id,
  categories,
  value,
  onChange,
}: {
  id: string;
  categories: CategoryOption[];
  value: string;
  onChange: (slug: string) => void;
}) {
  const router = useRouter();
  const [list, setList] = useState(categories);
  const [mode, setMode] = useState<null | "add" | "delete">(null);
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const [target, setTarget] = useState(value);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  const mains = list.filter((c) => !c.parent);
  const label = (slug: string) => list.find((c) => c.slug === slug)?.name ?? slug;

  function open(m: "add" | "delete") {
    setError("");
    setStep(0);
    setTarget(value);
    setMode(mode === m ? null : m);
  }

  function add() {
    setError("");
    start(async () => {
      const r = await addCategory({ name, parent: parent || null });
      if (!r.ok || !r.data) { setError(r.ok ? "Could not add – please try again." : r.error); return; }
      const slug = r.data.slug;
      const shown = parent ? `${label(parent)} › ${name.trim()}` : name.trim();
      setList((xs) => {
        if (!parent) return [...xs, { slug, name: shown, parent: null }];
        // put it after its main category's last sub-category
        let at = xs.findIndex((x) => x.slug === parent);
        while (at + 1 < xs.length && xs[at + 1].parent === parent) at++;
        return [...xs.slice(0, at + 1), { slug, name: shown, parent }, ...xs.slice(at + 1)];
      });
      onChange(slug);
      toast(r.message);
      setName("");
      setParent("");
      setMode(null);
      router.refresh();
    });
  }

  function remove() {
    setError("");
    start(async () => {
      const r = await deleteCategory(target);
      if (!r.ok) { setError(r.error); setStep(0); return; }
      const rest = list.filter((c) => c.slug !== target);
      setList(rest);
      if (value === target) onChange(rest[0]?.slug ?? "");
      toast(r.message);
      setStep(0);
      setMode(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {list.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </select>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-outline btn-sm" aria-expanded={mode === "add"} onClick={() => open("add")}>
          <Plus className="h-4 w-4" /> New category
        </button>
        <button type="button" className="btn-outline btn-sm" aria-expanded={mode === "delete"} onClick={() => open("delete")}>
          <Trash2 className="h-4 w-4" /> Delete a category
        </button>
      </div>

      {mode === "add" && (
        <div className="space-y-3 rounded-2xl border border-cream-300 bg-cream-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium">Add a new category</p>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-cream-200" onClick={() => setMode(null)} aria-label="Close"><X className="h-4 w-4" /></button>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Girls Frocks" autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (name.trim()) add(); } }} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Where</span>
            <select className="input" value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">New main category (like Sarees)</option>
              {mains.map((m) => <option key={m.slug} value={m.slug}>Inside {m.name}</option>)}
            </select>
          </label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <button type="button" className="btn-primary btn-sm" disabled={busy || !name.trim()} onClick={add}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add category
          </button>
          <p className="text-xs text-muted">It is selected for this product. Add a photo and description later on the Categories page.</p>
        </div>
      )}

      {mode === "delete" && (
        <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium text-red-800">Delete a category</p>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-full hover:bg-red-100" onClick={() => setMode(null)} aria-label="Close"><X className="h-4 w-4" /></button>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Category to delete</span>
            <select className="input" value={target} disabled={step > 0} onChange={(e) => { setTarget(e.target.value); setError(""); }}>
              {list.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}

          {step === 0 && (
            <button type="button" className="btn-danger btn-sm" disabled={!target} onClick={() => { setError(""); setStep(1); }}>
              <Trash2 className="h-4 w-4" /> Delete “{label(target)}”
            </button>
          )}
          {step === 1 && (
            <div className="space-y-2 rounded-xl bg-white p-3">
              <p className="text-sm"><b>Delete “{label(target)}”?</b> It will be removed from the website menu and category pages.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-danger btn-sm" onClick={() => setStep(2)}>Yes, delete</button>
                <button type="button" className="btn-outline btn-sm" onClick={() => setStep(0)}>Cancel</button>
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-2 rounded-xl border-2 border-red-300 bg-white p-3">
              <p className="flex items-start gap-2 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span><b>Are you really sure?</b> “{label(target)}” will be deleted for good. This cannot be undone.</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-danger btn-sm" disabled={busy} onClick={remove}>
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete permanently
                </button>
                <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => setStep(0)}>No, keep it</button>
              </div>
            </div>
          )}
          <p className="text-xs text-muted">A category can only be deleted when no products, sub-categories or home page sections use it.</p>
        </div>
      )}
    </div>
  );
}
