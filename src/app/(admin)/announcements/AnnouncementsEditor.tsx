"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { saveAnnouncements } from "@/app/actions/website";
import { Field, SaveBar, Toggle, useSaver } from "@/components/form";
import { Block, DateRange, ItemHead, Pill, move, newKey, scheduleLabel, strip } from "@/components/list";
import { LinkPicker, type PageOption } from "@/components/LinkPicker";
import { ANNOUNCEMENT_STYLES, type AnnouncementsFile } from "@/lib/types";

type Msg = AnnouncementsFile["messages"][number] & { key: string };

export function AnnouncementsEditor({ data, pages, today, promoCount }: { data: AnnouncementsFile; pages: PageOption[]; today: string; promoCount: number }) {
  const router = useRouter();
  const init = useMemo(
    () => ({ enabled: data.enabled, style: data.style, rotateSeconds: String(data.rotateSeconds ?? 5), messages: data.messages.map((m): Msg => ({ ...m, key: newKey() })) }),
    [data],
  );
  const [v, setV] = useState(init);
  const { pending, status, run } = useSaver();
  const dirty = strip(v) !== strip(init);
  const upMsg = (i: number, p: Partial<Msg>) => setV((x) => ({ ...x, messages: x.messages.map((m, j) => (j === i ? { ...m, ...p } : m)) }));
  const style = ANNOUNCEMENT_STYLES.find((s) => s.value === v.style) ?? ANNOUNCEMENT_STYLES[0];
  const live = v.messages.filter((m) => m.enabled && m.text.trim() && !["wait", "off"].includes(scheduleLabel(m.start, m.end, today)?.tone ?? ""));
  const [shown, setShown] = useState(0);

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <Toggle label="Show the announcement bar" hint="Switch off to remove the strip at the very top of the website completely." checked={v.enabled} onChange={(enabled) => setV((x) => ({ ...x, enabled }))} />
        <div>
          <span className="label">Preview</span>
          {v.enabled && live.length ? (
            <button type="button" onClick={() => setShown((n) => n + 1)} className="flex h-9 w-full items-center justify-center rounded-lg px-3 text-center text-[0.82rem] font-medium" style={{ background: style.bg, color: style.fg }} title="Tap to see the next message">
              ✿ {live[shown % live.length].text} ✿
            </button>
          ) : (
            <p className="rounded-lg border border-dashed border-cream-300 p-2 text-center text-xs text-muted">Nothing shown at the top today.</p>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="label">Colour</span>
            <div className="flex flex-wrap gap-2">
              {ANNOUNCEMENT_STYLES.map((s) => (
                <button key={s.value} type="button" onClick={() => setV((x) => ({ ...x, style: s.value }))} aria-pressed={v.style === s.value} className={`flex h-9 items-center gap-2 rounded-full border px-3 text-xs ${v.style === s.value ? "border-maroon-700 ring-2 ring-maroon-700/20" : "border-cream-300"}`}>
                  <span className="size-4 rounded-full border border-black/10" style={{ background: s.bg }} />
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <Field label="Seconds per message" hint="When there is more than one message, they take turns.">
            {(id) => <input id={id} className="input" inputMode="numeric" value={v.rotateSeconds} onChange={(e) => setV((x) => ({ ...x, rotateSeconds: e.target.value.replace(/\D/g, "").slice(0, 2) }))} />}
          </Field>
        </div>
        {promoCount > 0 && <p className="hint !mt-0">{promoCount} offer(s) from Offers &amp; Promotions also appear in this bar.</p>}
      </div>

      <Block
        title="Messages"
        sub="Short lines, e.g. “Free delivery in Hyderabad above ₹2,000”. Each can open a page and have its own dates."
        addLabel="Add message"
        onAdd={v.messages.length < 10 ? () => setV((x) => ({ ...x, messages: [...x.messages, { key: newKey(), id: "", enabled: true, text: "", href: "", start: null, end: null }] })) : undefined}
      >
        <div className="space-y-3">
          {v.messages.map((m, i) => {
            const sch = scheduleLabel(m.start, m.end, today);
            return (
              <div key={m.key} className="card">
                <ItemHead
                  title={`Message ${i + 1}`}
                  i={i}
                  count={v.messages.length}
                  onMove={(to) => setV((x) => ({ ...x, messages: move(x.messages, i, to) }))}
                  enabled={m.enabled}
                  onToggle={(enabled) => upMsg(i, { enabled })}
                  badge={sch && <Pill tone={sch.tone}>{sch.text}</Pill>}
                  onDelete={() => setV((x) => ({ ...x, messages: x.messages.filter((_, j) => j !== i) }))}
                />
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Text" className="md:col-span-2" hint={`${m.text.length}/120`}>
                    {(id) => <input id={id} className="input" maxLength={120} value={m.text} onChange={(e) => upMsg(i, { text: e.target.value })} />}
                  </Field>
                  <div>
                    <label className="mb-2 flex items-center gap-2 text-sm">
                      <input type="checkbox" className="size-4 accent-maroon-700" checked={Boolean(m.href)} onChange={(e) => upMsg(i, { href: e.target.checked ? "/shop" : "" })} />
                      Open a page when tapped
                    </label>
                    {m.href && <LinkPicker value={m.href} onChange={(href) => upMsg(i, { href })} pages={pages} />}
                  </div>
                  <DateRange start={m.start} end={m.end} onChange={(d) => upMsg(i, d)} />
                </div>
              </div>
            );
          })}
          {!v.messages.length && <p className="card text-sm text-muted">No messages yet.</p>}
        </div>
      </Block>

      <SaveBar
        dirty={dirty}
        pending={pending}
        status={status}
        disabled={!dirty}
        onSave={() =>
          run(
            () => saveAnnouncements({ enabled: v.enabled, style: v.style, rotateSeconds: v.rotateSeconds || 5, messages: v.messages.map(({ key: _k, ...m }) => (void _k, m)) }),
            () => router.refresh(),
          )
        }
      />
    </div>
  );
}
