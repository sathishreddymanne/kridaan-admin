import { slugify } from "./facets";
import type { RawProduct } from "./types";

export const CATEGORY_PREFIX: Record<string, string> = {
  "silk-sarees": "SLK",
  "cotton-sarees": "CTN",
  "handloom-sarees": "HDL",
  "designer-sarees": "DSG",
  "traditional-sarees": "TRD",
  "dress-materials": "DRM",
  "womens-fashion": "WMN",
  "kids-fashion": "KID",
};

/** KC-SLK-007 style ids, never re-using a number. */
export function nextId(products: RawProduct[], category: string): string {
  const short = CATEGORY_PREFIX[category] ?? (category.replace(/[^a-z]/g, "").slice(0, 3).toUpperCase() || "PRD");
  const prefix = `KC-${short}-`;
  const used = products.filter((p) => p.id.startsWith(prefix)).map((p) => Number(p.id.slice(prefix.length)) || 0);
  const n = (used.length ? Math.max(...used) : 0) + 1;
  return prefix + String(n).padStart(3, "0");
}

export function uniqueSlug(products: RawProduct[], name: string, selfId?: string): string {
  const base = slugify(name).slice(0, 80).replace(/-+$/, "") || "product";
  const taken = new Set(products.filter((p) => p.id !== selfId).map((p) => p.slug));
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
  return slug;
}

/** YYYY-MM-DD in Indian time */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** unique file name part for a new image */
export const fileStamp = (i = 0) => `${Date.now().toString(36)}${i ? `-${i}` : ""}`;
