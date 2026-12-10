"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { ImagePlus, LoaderCircle, Smartphone, Monitor } from "lucide-react";
import { saveBanners } from "@/app/actions/website";
import { Field, SaveBar, Toggle, usePhotoUpload, useSaver } from "@/components/form";
import { Block, DateRange, ItemHead, Pill, move, newKey, scheduleLabel, strip, useDragList } from "@/components/list";
import { LinkPicker, type PageOption } from "@/components/LinkPicker";
import { previewOf, toRef, type ImageValue } from "@/lib/client/images";
import type { HeroSlide } from "@/lib/types";

interface Slide {
  key: string;
  id: string;
  enabled: boolean;
  start: string | null;
  end: string | null;
  eyebrow: string;
  title: string;
  text: string;
  ctaLabel: string;
  ctaHref: string;
  cta2Label: string;
  cta2Href: string;
  image: ImageValue;
  mobileImage: ImageValue;
  photo: boolean;
}

const toSlide = (s: HeroSlide): Slide => ({
  key: newKey(),
  id: s.id,
  enabled: s.enabled !== false,
  start: s.start ?? null,
  end: s.end ?? null,
  eyebrow: s.eyebrow,
  title: s.title,
  text: s.text,
  ctaLabel: s.cta.label,
  ctaHref: s.cta.href,
  cta2Label: s.secondaryCta?.label ?? "",
  cta2Href: s.secondaryCta?.href ?? "/shop",
  image: { src: s.image },
  mobileImage: { src: s.mobileImage },
  photo: Boolean(s.photo),
});

/** one photo → both banners, or a separate photo for phones / computers */
function BannerPhotos({ slide, onChange, onBusy }: { slide: Slide; onChange: (p: Partial<Slide>) => void; onBusy: (b: boolean) => void }) {
  const { busy, error, handle } = usePhotoUpload();
  const [focus, setFocus] = useState(0.3);
  const run = async (file: File, which: "both" | "wide" | "tall") => {
    onBusy(true);
    const wide = which !== "tall" ? await handle(file, { width: 1920, height: 960, focusY: focus }) : null;
    const tall = which !== "wide" ? await handle(file, { width: 900, height: 1200, focusY: focus }) : null;
    onBusy(false);
    if (which === "both" && wide && tall) onChange({ image: wide, mobileImage: tall });
    if (which === "wide" && wide) onChange({ image: wide });
    if (which === "tall" && tall) onChange({ mobileImage: tall });
  };
  const picker = (which: "both" | "wide" | "tall", label: React.ReactNode, cls = "btn-outline btn-sm") => (
    <label className={`${cls} ${busy ? "pointer-events-none opacity-60" : ""}`}>
      {label}
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run(f, which); }} />
    </label>
  );
  return (
    <div className="space-y-2">
      <span className="label">Banner photos</span>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <figure className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewOf(slide.image)} alt="Computer banner" className="aspect-[2/1] w-full rounded-xl bg-cream-100 object-cover" />
          <figcaption className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[0.65rem] text-white"><Monitor className="size-3" /> Computer</figcaption>
        </figure>
        <figure className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewOf(slide.mobileImage)} alt="Phone banner" className="aspect-[3/4] h-full max-h-[9.5rem] rounded-xl bg-cream-100 object-cover" />
          <figcaption className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[0.65rem] text-white"><Smartphone className="size-3" /> Phone</figcaption>
        </figure>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {picker("both", <>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {busy ? "Uploading…" : "One photo for both"}</>, "btn btn-sm")}
        {picker("wide", <><Monitor className="size-4" /> Computer only</>)}
        {picker("tall", <><Smartphone className="size-4" /> Phone only</>)}
        <label className="flex items-center gap-2 text-xs text-muted">
          Keep in view:
          <select className="input !h-8 w-auto !text-xs" value={focus} onChange={(e) => setFocus(Number(e.target.value))}>
            <option value={0}>Top</option>
            <option value={0.3}>Upper part</option>
            <option value={0.5}>Middle</option>
            <option value={1}>Bottom</option>
          </select>
        </label>
      </div>
      <p className="hint !mt-0">Photos are resized automatically (computer 1920×960, phone 900×1200). Your original file is not changed.</p>
      {error && <p className="text-xs text-maroon-600">{error}</p>}
    </div>
  );
}

export function BannersEditor({ slides: s0, pages, today, storefrontUrl }: { slides: HeroSlide[]; pages: PageOption[]; today: string; storefrontUrl: string }) {
  const router = useRouter();
  const init = useMemo(() => s0.map(toSlide), [s0]);
  const [slides, setSlides] = useState(init);
  const [busyCount, setBusyCount] = useState(0);
  const [dragging, setDragging] = useState<number | null>(null);
  const onBusy = useCallback((b: boolean) => setBusyCount((c) => Math.max(0, c + (b ? 1 : -1))), []);
  const { pending, status, run, setStatus } = useSaver();
  const dirty = strip(slides) !== strip(init);
  const up = (i: number, p: Partial<Slide>) => setSlides((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const drag = useDragList((a, b) => setSlides((xs) => move(xs, a, b)), dragging, setDragging);
  const visible = slides.filter((s) => s.enabled).length;

  function save() {
    if (busyCount) return setStatus({ kind: "error", text: "Please wait for photos to finish uploading." });
    run(
      () =>
        saveBanners(
          slides.map((s) => ({
            id: s.id,
            enabled: s.enabled,
            start: s.start,
            end: s.end,
            eyebrow: s.eyebrow,
            title: s.title,
            text: s.text,
            cta: { label: s.ctaLabel, href: s.ctaHref },
            secondaryCta: s.cta2Label.trim() ? { label: s.cta2Label, href: s.cta2Href } : null,
            image: toRef(s.image),
            mobileImage: toRef(s.mobileImage),
            photo: s.photo,
          })),
        ),
      () => router.refresh(),
    );
  }

  return (
    <div className="space-y-6">
      <Block
        title={`Top banners (${visible} shown)`}
        sub="The large sliding banners at the top of the home page. Drag ⠿ or use the arrows to change the order."
        addLabel="Add banner"
        onAdd={slides.length < 8 && slides.length ? () => setSlides((xs) => [...xs, { ...xs[xs.length - 1], key: newKey(), id: "", eyebrow: "", title: "New banner", text: "", photo: false, start: null, end: null, enabled: false }]) : undefined}
        actions={storefrontUrl ? <a className="btn-outline btn-sm" href={storefrontUrl} target="_blank" rel="noreferrer">Preview website</a> : null}
      >
        {!visible && <p className="card border-amber-300 bg-amber-50 text-sm">All banners are hidden – the top of the home page starts with the categories.</p>}
        <div className="space-y-3">
          {slides.map((s, i) => {
            const sch = scheduleLabel(s.start, s.end, today);
            return (
              <div key={s.key} {...drag.item(i)} className={`card ${drag.item(i).className} ${s.enabled ? "" : "opacity-75"}`}>
                <ItemHead
                  title={`${i + 1}. ${s.title || "Banner"}`}
                  i={i}
                  count={slides.length}
                  drag={drag}
                  onMove={(to) => setSlides((xs) => move(xs, i, to))}
                  enabled={s.enabled}
                  onToggle={(v) => up(i, { enabled: v })}
                  badge={sch && <Pill tone={sch.tone}>{sch.text}</Pill>}
                  onDelete={() => confirm(`Delete banner “${s.title}”?`) && setSlides((xs) => xs.filter((_, j) => j !== i))}
                />
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-4">
                    <BannerPhotos slide={s} onChange={(p) => up(i, p)} onBusy={onBusy} />
                    <DateRange start={s.start} end={s.end} onChange={(v) => up(i, v)} />
                  </div>
                  <div className="grid grid-cols-2 content-start gap-3">
                    <Field label="Small heading" className="col-span-2">{(id) => <input id={id} className="input" value={s.eyebrow} onChange={(e) => up(i, { eyebrow: e.target.value })} />}</Field>
                    <Field label="Title" className="col-span-2">{(id) => <input id={id} className="input" value={s.title} onChange={(e) => up(i, { title: e.target.value })} />}</Field>
                    <Field label="Text" className="col-span-2">{(id) => <textarea id={id} className="input !min-h-16" rows={2} value={s.text} onChange={(e) => up(i, { text: e.target.value })} />}</Field>
                    <Field label="Button text">{(id) => <input id={id} className="input" value={s.ctaLabel} onChange={(e) => up(i, { ctaLabel: e.target.value })} />}</Field>
                    <Field label="Button opens">{(id) => <LinkPicker id={id} value={s.ctaHref} onChange={(v) => up(i, { ctaHref: v })} pages={pages} />}</Field>
                    <Field label="2nd button text" hint="Empty = no 2nd button">{(id) => <input id={id} className="input" value={s.cta2Label} onChange={(e) => up(i, { cta2Label: e.target.value })} />}</Field>
                    {s.cta2Label.trim() && <Field label="2nd button opens">{(id) => <LinkPicker id={id} value={s.cta2Href} onChange={(v) => up(i, { cta2Href: v })} pages={pages} />}</Field>}
                    <div className="col-span-2">
                      <Toggle label="Real photo" hint="On phones, show only the buttons so the photo stays clear" checked={s.photo} onChange={(v) => up(i, { photo: v })} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Block>
      <SaveBar dirty={dirty} pending={pending} status={status} onSave={save} disabled={!dirty || busyCount > 0} />
    </div>
  );
}
