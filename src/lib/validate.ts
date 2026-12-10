import { UserError } from "./content";

export function text(v: unknown, label: string, max: number, required = false): string {
  const s = typeof v === "string" ? v.replace(/\s+$/g, "").replace(/^\s+/g, "") : "";
  if (required && !s) throw new UserError(`${label} is required.`);
  if (s.length > max) throw new UserError(`${label} is too long (max ${max} characters).`);
  return s;
}

export function money(v: unknown, label: string, required = true): number | null {
  if ((v === null || v === "" || v === undefined) && !required) return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,₹\s]/g, ""));
  if (!Number.isFinite(n) || n < 1 || n > 10_00_000) throw new UserError(`${label} must be a number between 1 and 10,00,000.`);
  return Math.round(n);
}

export function int(v: unknown, label: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new UserError(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}

/** internal link ("/shop?off=50") or a full https:// address */
export function href(v: unknown, label: string): string {
  const s = text(v, label, 300, true);
  if (/^\/(?!\/)[^\s]*$/.test(s) || /^https:\/\/[^\s]+$/.test(s)) return s;
  throw new UserError(`${label} must start with / (a page on the site) or https://`);
}

export function optionalUrl(v: unknown, label: string): string {
  const s = text(v, label, 300);
  if (!s) return "";
  if (!/^https?:\/\/[^\s]+$/.test(s)) throw new UserError(`${label} must be a full web address starting with https://`);
  return s;
}

/** public image path already on the site, e.g. /images/banners/x.webp */
export function imagePath(v: unknown, label: string): string {
  const s = text(v, label, 300, true);
  if (!/^\/images\/[a-z0-9][a-z0-9/_.-]*\.(webp|jpg|jpeg|png|svg)$/i.test(s) || s.includes("..")) {
    throw new UserError(`${label} is not a valid image.`);
  }
  return s;
}

export function bool(v: unknown): boolean {
  return v === true;
}
