"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveBusiness } from "@/app/actions/site";
import { Field, SaveBar, useSaver } from "@/components/form";
import { Phone } from "lucide-react";
import type { FloatingButton, SiteFile } from "@/lib/types";

const FAB_CHOICES: { value: FloatingButton; label: string; hint: string }[] = [
  { value: "call", label: "Call button", hint: "Customers tap to phone you" },
  { value: "whatsapp", label: "WhatsApp button", hint: "Opens a WhatsApp chat" },
  { value: "both", label: "Both", hint: "Call and WhatsApp, one above the other" },
  { value: "none", label: "No button", hint: "Nothing in the corner" },
];

export function BusinessForm({ site }: { site: SiteFile }) {
  const router = useRouter();
  const [s, setS] = useState(site);
  const { pending, status, run } = useSaver();
  const dirty = JSON.stringify(s) !== JSON.stringify(site);
  const set = <G extends "brand" | "contact" | "address" | "social">(g: G, k: keyof SiteFile[G], v: string) => setS((x) => ({ ...x, [g]: { ...x[g], [k]: v } }));
  const txt = <G extends "brand" | "contact" | "address" | "social">(g: G, k: keyof SiteFile[G] & string, label: string, extra: { placeholder?: string; hint?: string; inputMode?: "numeric" | "tel" | "email" | "url"; className?: string } = {}) => (
    <Field label={label} hint={extra.hint} className={extra.className}>
      {(id) => <input id={id} className="input" inputMode={extra.inputMode} placeholder={extra.placeholder} value={String(s[g][k] ?? "")} onChange={(e) => set(g, k, e.target.value)} />}
    </Field>
  );
  const wa = s.contact.whatsappNumber.replace(/\D/g, "");

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card space-y-3">
        <h2 className="section-title">Contact</h2>
        {txt("contact", "whatsappNumber", "WhatsApp number", { inputMode: "tel", hint: "91 + 10-digit mobile number. All enquiry buttons send messages here.", placeholder: "919876543210" })}
        {/^91\d{10}$/.test(wa) && (
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="text-xs text-whatsapp underline">Test this number on WhatsApp</a>
        )}
        {txt("contact", "phone", "Phone number", { inputMode: "tel", placeholder: "+91 98765 43210", hint: "Used by the Call button. Leave empty to call the WhatsApp number." })}
        <fieldset className="space-y-2">
          <legend className="label">Round button in the corner of the website</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {FAB_CHOICES.map((o) => (
              <label key={o.value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${(s.floatingButton ?? "call") === o.value ? "border-maroon-600 bg-cream-50 ring-1 ring-maroon-600" : "border-cream-300 bg-white hover:border-gold-500"}`}>
                <input type="radio" name="floatingButton" className="mt-1 accent-maroon-700" checked={(s.floatingButton ?? "call") === o.value} onChange={() => setS((x) => ({ ...x, floatingButton: o.value }))} />
                <span><span className="block font-medium">{o.label}</span><span className="block text-xs text-muted">{o.hint}</span></span>
              </label>
            ))}
          </div>
          {(s.floatingButton ?? "call") !== "none" && (s.floatingButton ?? "call") !== "whatsapp" && (
            <p className="flex items-center gap-1.5 text-xs text-muted"><Phone className="size-3.5" /> Calls go to: <b className="text-ink">{s.contact.phone.trim() || (wa ? `+${wa} (WhatsApp number)` : "– add a phone number –")}</b></p>
          )}
        </fieldset>
        {txt("contact", "email", "Email", { inputMode: "email" })}
        <Field label="Business hours">
          {(id) => <input id={id} className="input" placeholder="e.g. Mon–Sat 10 am – 8 pm, Sun 11 am – 2 pm" value={s.businessHours} onChange={(e) => setS((x) => ({ ...x, businessHours: e.target.value }))} />}
        </Field>
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">Shop address</h2>
        {txt("address", "line1", "Door no. & street")}
        {txt("address", "line2", "Building / landmark")}
        <div className="grid grid-cols-2 gap-3">
          {txt("address", "area", "Area")}
          {txt("address", "city", "City")}
          {txt("address", "state", "State")}
          {txt("address", "pincode", "PIN code", { inputMode: "numeric" })}
        </div>
        {txt("address", "mapUrl", "Google Maps link", { inputMode: "url", placeholder: "https://maps.app.goo.gl/…", hint: "Open your shop in Google Maps → Share → Copy link" })}
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">Brand</h2>
        {txt("brand", "name", "Business name")}
        {txt("brand", "tagline", "Tagline")}
        <Field label="About the business" hint="Used in the footer and for Google search results">
          {(id) => <textarea id={id} className="input" rows={4} value={s.brand.description} onChange={(e) => set("brand", "description", e.target.value)} />}
        </Field>
      </section>

      <section className="card space-y-3">
        <h2 className="section-title">Social media</h2>
        {txt("social", "instagram", "Instagram link", { inputMode: "url", placeholder: "https://instagram.com/…" })}
        {txt("social", "facebook", "Facebook link", { inputMode: "url", placeholder: "https://facebook.com/…" })}
        {txt("social", "youtube", "YouTube link", { inputMode: "url", placeholder: "https://youtube.com/@…" })}
      </section>

      <SaveBar dirty={dirty} pending={pending} status={status} onSave={() => run(() => saveBusiness(s), () => router.refresh())} disabled={!dirty} />
    </div>
  );
}
