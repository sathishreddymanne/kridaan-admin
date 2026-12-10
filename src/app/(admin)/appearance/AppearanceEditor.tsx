"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { saveAppearance } from "@/app/actions/website";
import { Field, ImageSlot, SaveBar, useSaver } from "@/components/form";
import { strip } from "@/components/list";
import { previewOf, toRef, type ImageValue } from "@/lib/client/images";
import { THEMES, type AppearanceFile } from "@/lib/types";

/** Safe, ready-made styles only – every preset keeps text readable. */
export function AppearanceEditor({ data, brandName }: { data: AppearanceFile; brandName: string }) {
  const router = useRouter();
  const init = useMemo(
    () => ({ theme: data.theme, headerStyle: data.headerStyle, logoSubtitle: data.logoSubtitle ?? "Collections", logo: data.logo ? ({ src: data.logo } as ImageValue) : null, footerNote: data.footerNote ?? "" }),
    [data],
  );
  const [v, setV] = useState(init);
  const [busy, setBusy] = useState(0);
  const onBusy = useCallback((b: boolean) => setBusy((c) => Math.max(0, c + (b ? 1 : -1))), []);
  const { pending, status, run } = useSaver();
  const dirty = strip(v) !== strip(init);
  const theme = THEMES.find((t) => t.value === v.theme) ?? THEMES[0];
  const [main, gold] = theme.swatch;

  return (
    <div className="space-y-6">
      {/* live preview */}
      <div className="card space-y-2">
        <span className="label">Preview</span>
        <div className="overflow-hidden rounded-2xl border border-cream-200">
          <div className="h-6 text-center text-[0.7rem] leading-6" style={{ background: "#22040a", color: "#fbf7f0" }}>
            Announcement bar
          </div>
          <div className="flex h-16 items-center justify-center" style={{ background: v.headerStyle === "plain" ? main : `linear-gradient(160deg, ${main}, #000a)` }}>
            <span className="flex flex-col items-center">
              {v.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewOf(v.logo)} alt="" className="h-9 w-auto object-contain" />
              ) : (
                <span className="font-serif text-2xl font-bold italic" style={{ color: gold }}>Kridaan</span>
              )}
              {v.logoSubtitle && <span className="text-[0.55rem] font-bold uppercase tracking-[0.3em]" style={{ color: gold }}>{v.logoSubtitle}</span>}
            </span>
          </div>
          <div className="flex items-center gap-3 bg-[#fbf7f0] p-4">
            <span className="inline-flex h-9 items-center rounded-full px-4 text-sm text-white" style={{ background: main }}>Shop now</span>
            <span className="font-serif text-lg font-semibold" style={{ color: main }}>Section title</span>
            <span className="text-xs" style={{ color: gold }}>★ Gold accents</span>
          </div>
          <div className="px-4 py-3 text-center text-xs" style={{ background: main, color: "#fbf7f0cc" }}>© {brandName} · {v.footerNote || "Tradition Woven with Elegance"}</div>
        </div>
      </div>

      <div className="card space-y-3">
        <span className="label">Colour style</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {THEMES.map((t) => (
            <button key={t.value} type="button" aria-pressed={v.theme === t.value} onClick={() => setV((x) => ({ ...x, theme: t.value }))} className={`flex items-center gap-3 rounded-xl border p-3 text-left text-sm ${v.theme === t.value ? "border-maroon-700 ring-2 ring-maroon-700/20" : "border-cream-300"}`}>
              <span className="flex">
                <span className="size-7 rounded-l-full" style={{ background: t.swatch[0] }} />
                <span className="size-7 rounded-r-full" style={{ background: t.swatch[1] }} />
              </span>
              {t.label}
            </button>
          ))}
        </div>
        <p className="hint !mt-0">Changes the main colour of the header, buttons, headings and footer. Gold accents stay. Photos are not changed.</p>
        <Field label="Header look">
          {(id) => (
            <select id={id} className="input" value={v.headerStyle} onChange={(e) => setV((x) => ({ ...x, headerStyle: e.target.value as "velvet" | "plain" }))}>
              <option value="velvet">Velvet (soft shine)</option>
              <option value="plain">Plain colour</option>
            </select>
          )}
        </Field>
      </div>

      <div className="card grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div className="space-y-2">
          <ImageSlot label="Own logo (optional)" value={v.logo} onChange={(logo) => setV((x) => ({ ...x, logo }))} opts={{ max: 800 }} aspect="aspect-[8/5]" removable onBusy={onBusy} />
          <p className="hint !mt-0">Empty = the Kridaan logo. Use a PNG with a transparent background.</p>
        </div>
        <div className="space-y-3">
          <Field label="Word under the logo" hint="e.g. Collections – leave empty for none">
            {(id) => <input id={id} className="input" maxLength={20} value={v.logoSubtitle} onChange={(e) => setV((x) => ({ ...x, logoSubtitle: e.target.value }))} />}
          </Field>
          <Field label="Footer line" hint="Bottom right of every page – empty = your tagline">
            {(id) => <input id={id} className="input" maxLength={80} value={v.footerNote} onChange={(e) => setV((x) => ({ ...x, footerNote: e.target.value }))} />}
          </Field>
          <p className="hint">Business name, tagline, phone, WhatsApp and social links are on the <a className="underline" href="/business">Contact &amp; social</a> page.</p>
        </div>
      </div>

      <SaveBar
        dirty={dirty}
        pending={pending}
        status={status}
        disabled={!dirty || busy > 0}
        onSave={() => run(() => saveAppearance({ ...v, logo: v.logo ? toRef(v.logo) : null }), () => router.refresh())}
      />
    </div>
  );
}
