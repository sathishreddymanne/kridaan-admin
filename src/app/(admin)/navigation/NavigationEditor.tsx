"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { saveNavigation } from "@/app/actions/website";
import { SaveBar, useSaver } from "@/components/form";
import { Block, ItemHead, move, newKey, strip } from "@/components/list";
import { LinkPicker, type PageOption } from "@/components/LinkPicker";
import type { Link, NavigationFile } from "@/lib/types";

type L = Link & { key: string };
const keyed = (l: Link[]) => l.map((x) => ({ ...x, key: newKey() }));

function LinkList({ title, sub, list, set, max, pages }: { title: string; sub: string; list: L[]; set: (l: L[]) => void; max: number; pages: PageOption[] }) {
  return (
    <Block title={title} sub={sub} addLabel="Add link" onAdd={list.length < max ? () => set([...list, { key: newKey(), label: "New link", href: "/shop" }]) : undefined}>
      <div className="space-y-2">
        {list.map((l, i) => (
          <div key={l.key} className="card !p-3">
            <ItemHead title={l.label || "Link"} i={i} count={list.length} onMove={(to) => set(move(list, i, to))} onDelete={() => set(list.filter((_, j) => j !== i))} />
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="input" aria-label="Link name" maxLength={40} value={l.label} onChange={(e) => set(list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <LinkPicker value={l.href} onChange={(href) => set(list.map((x, j) => (j === i ? { ...x, href } : x)))} pages={pages} />
            </div>
          </div>
        ))}
        {!list.length && <p className="card text-sm text-muted">No links.</p>}
      </div>
    </Block>
  );
}

export function NavigationEditor({ data, pages }: { data: NavigationFile; pages: PageOption[] }) {
  const router = useRouter();
  const init = useMemo(() => ({ header: keyed(data.header), collections: keyed(data.footer.collections), help: keyed(data.footer.help) }), [data]);
  const [v, setV] = useState(init);
  const { pending, status, run } = useSaver();
  const dirty = strip(v) !== strip(init);
  const plain = (l: L[]) => l.map(({ label, href }) => ({ label, href }));
  return (
    <div className="space-y-8">
      <p className="card text-sm text-muted">The “Shop” menu with all categories is always first and is built from the Categories page automatically.</p>
      <LinkList title="Top menu (computer)" sub="Shown after “Shop” in the header." list={v.header} set={(header) => setV((x) => ({ ...x, header }))} max={8} pages={pages} />
      <LinkList title="Footer – Collections" sub="First list of links in the footer." list={v.collections} set={(collections) => setV((x) => ({ ...x, collections }))} max={10} pages={pages} />
      <LinkList title="Footer – Help" sub="Second list of links in the footer." list={v.help} set={(help) => setV((x) => ({ ...x, help }))} max={10} pages={pages} />
      <SaveBar dirty={dirty} pending={pending} status={status} disabled={!dirty} onSave={() => run(() => saveNavigation({ header: plain(v.header), footer: { collections: plain(v.collections), help: plain(v.help) } }), () => router.refresh())} />
    </div>
  );
}
