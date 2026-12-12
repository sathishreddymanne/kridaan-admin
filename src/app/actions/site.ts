"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { endSession, requireAdmin } from "@/lib/auth";
import { mutate, UserError } from "@/lib/content";
import { FLOATING_BUTTONS, type ActionResult, type SiteFile } from "@/lib/types";
import { optionalUrl, text } from "@/lib/validate";

export async function logout() {
  await endSession();
  redirect("/login");
}

// ---------------- business details ----------------
export async function saveBusiness(input: SiteFile): Promise<ActionResult> {
  await requireAdmin();
  const res = await mutate("update business details", (c) => {
    const s = c.site;
    const b = input.brand ?? {};
    s.brand = {
      ...s.brand,
      name: text(b.name, "Business name", 60, true),
      tagline: text(b.tagline, "Tagline", 80),
      description: text(b.description, "About the business", 400),
    };
    const wa = String(input.contact?.whatsappNumber ?? "").replace(/[\s+()-]/g, "");
    if (!/^91\d{10}$/.test(wa)) throw new UserError("WhatsApp number must be 91 followed by the 10-digit mobile number, e.g. 919876543210.");
    const email = text(input.contact?.email, "Email", 120);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError("Email address does not look right.");
    s.contact = { whatsappNumber: wa, phone: text(input.contact?.phone, "Phone", 40), email };
    const a = input.address ?? ({} as SiteFile["address"]);
    const pin = text(a.pincode, "PIN code", 6);
    if (pin && !/^\d{6}$/.test(pin)) throw new UserError("PIN code must be 6 digits.");
    s.address = {
      line1: text(a.line1, "Address line 1", 120),
      line2: text(a.line2, "Address line 2", 120),
      area: text(a.area, "Area", 80),
      city: text(a.city, "City", 60),
      state: text(a.state, "State", 60),
      pincode: pin,
      country: text(a.country, "Country", 40) || "India",
      mapUrl: optionalUrl(a.mapUrl, "Google Maps link"),
    };
    s.businessHours = text(input.businessHours, "Business hours", 120);
    const fb = input.floatingButton ?? "call";
    if (!FLOATING_BUTTONS.includes(fb)) throw new UserError("Choose what the round corner button does.");
    s.floatingButton = fb;
    const phoneDigits = s.contact.phone.replace(/\D/g, "");
    if (s.contact.phone && phoneDigits.length < 10) throw new UserError("Phone number needs at least 10 digits, e.g. +91 98765 43210.");
    s.social = {
      instagram: optionalUrl(input.social?.instagram, "Instagram link"),
      facebook: optionalUrl(input.social?.facebook, "Facebook link"),
      youtube: optionalUrl(input.social?.youtube, "YouTube link"),
    };
  }, "Business details saved");
  revalidatePath("/", "layout");
  return res;
}
