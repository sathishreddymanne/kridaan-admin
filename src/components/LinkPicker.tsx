"use client";

export interface PageOption {
  href: string;
  label: string;
}

/** choose a page of the website, or type any link */
export function LinkPicker({ value, onChange, pages, id }: { value: string; onChange: (v: string) => void; pages: PageOption[]; id?: string }) {
  const known = pages.some((p) => p.href === value);
  const custom = !known;
  return (
    <div className="space-y-1.5">
      <select id={id} className="input" value={known ? value : "__custom"} onChange={(e) => onChange(e.target.value === "__custom" ? (custom ? value : "/") : e.target.value)}>
        {pages.map((p) => <option key={p.href} value={p.href}>{p.label}</option>)}
        <option value="__custom">Other link…</option>
      </select>
      {custom && <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder="/shop?off=20 or https://…" aria-label="Custom link" />}
    </div>
  );
}
