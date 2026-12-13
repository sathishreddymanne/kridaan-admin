"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { mutate, UserError } from "@/lib/content";
import { COLORS, FABRICS, OCCASIONS, slugify } from "@/lib/facets";
import { nextId, today, uniqueSlug } from "@/lib/ids";
import { placeImages, placeOne, removeUnused, type ImageRef } from "@/lib/images";
import type { Change } from "@/lib/store";
import { AVAILABILITY, FLAGS, type ActionResult, type Availability, type Content, type Draft, type FlagKey, type RawProduct } from "@/lib/types";
import { bool, int, money, text } from "@/lib/validate";

export interface ProductInput {
  id?: string;
  name: string;
  category: string;
  price: number | string;
  originalPrice: number | string | null;
  description: string;
  availability: Availability;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  details: { fabric: string; length: string; occasion: string; care: string };
  /** "" = work it out automatically */
  fabricType: string;
  /** null = work it out automatically */
  colors: string[] | null;
  occasions: string[] | null;
  images: ImageRef[];
  /** product tags, e.g. ["festive", "special-offer"] */
  tags?: string[];
  /** manual display order – "" / null = automatic */
  sortOrder?: number | string | null;
}

function cleanTags(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const tags = [...new Set(v.map((t) => slugify(String(t)).slice(0, 30)).filter(Boolean))];
  if (tags.length > 15) throw new UserError("Up to 15 tags per product.");
  return tags;
}

function cleanSortOrder(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  return int(v, "Display order", 1, 9999);
}

function category(c: Content, v: unknown): string {
  const slug = String(v);
  if (!c.categories.categories.some((x) => x.slug === slug)) throw new UserError("Please choose a category.");
  return slug;
}

function availability(v: unknown): Availability {
  const a = AVAILABILITY.find((x) => x.value === v);
  if (!a) throw new UserError("Please choose availability.");
  return a.value;
}

function pricePair(price: unknown, mrp: unknown) {
  const p = money(price, "Price")!;
  const o = money(mrp, "Original price (MRP)", false);
  if (o !== null && o <= p) throw new UserError("Original price (MRP) must be higher than the price – or leave it empty.");
  return { price: p, originalPrice: o };
}

function pickList(v: unknown, allowed: string[]): string[] | undefined {
  if (v === null || v === undefined) return undefined;
  if (!Array.isArray(v)) return undefined;
  return [...new Set(v.map(String).filter((x) => allowed.includes(x)))];
}

function applyInput(c: Content, input: ProductInput, target: RawProduct, changes: Change[]) {
  target.name = text(input.name, "Product name", 140, true);
  target.category = category(c, input.category);
  Object.assign(target, pricePair(input.price, input.originalPrice));
  target.description = text(input.description, "Description", 2000);
  target.availability = availability(input.availability);
  for (const f of FLAGS) target[f.key] = bool(input[f.key]);
  const d = input.details ?? {};
  target.details = {
    ...target.details,
    fabric: text(d.fabric, "Fabric", 120),
    length: text(d.length, "Length / size", 160),
    occasion: text(d.occasion, "Occasion", 120),
    care: text(d.care, "Care", 200),
  };
  for (const k of Object.keys(target.details)) if (!target.details[k]) delete target.details[k];

  const fabricType = text(input.fabricType, "Fabric filter", 40);
  if (fabricType && FABRICS.some((f) => f.label === fabricType)) target.fabricType = fabricType;
  else delete target.fabricType;
  const colors = pickList(input.colors, COLORS.map((x) => x.slug));
  if (colors) target.colors = colors;
  else delete target.colors;
  const occasions = pickList(input.occasions, OCCASIONS.map((x) => x.slug));
  if (occasions) target.occasions = occasions;
  else delete target.occasions;

  if (input.tags !== undefined) target.tags = cleanTags(input.tags);
  if (input.sortOrder !== undefined) {
    const so = cleanSortOrder(input.sortOrder);
    if (so == null) delete target.sortOrder;
    else target.sortOrder = so;
  }

  const images = placeImages(input.images, `/images/products/${target.id.toLowerCase()}`, "Photos", changes);
  if (images.length > 12) throw new UserError("Up to 12 photos per product.");
  target.images = images;
  target.updatedAt = today();
}

/** new product with keys in the same order as content/products.json */
function blank(id: string, category: string): RawProduct {
  return {
    id,
    slug: "",
    name: "",
    category,
    price: 0,
    originalPrice: null,
    description: "",
    images: [],
    availability: "in_stock",
    isNewArrival: false,
    isTrending: false,
    isBestSeller: false,
    isFeatured: false,
    details: {},
    tags: [],
    isDemo: false,
    createdAt: today(),
    updatedAt: today(),
  };
}

export async function saveProduct(input: ProductInput): Promise<ActionResult<{ id: string }>> {
  await requireAdmin();
  let id = input.id ?? "";
  const res = await mutate(
    input.id ? `update product ${input.id}` : `add product ${String(input.name).slice(0, 60)}`,
    (c) => {
      const changes: Change[] = [];
      const list = c.products.products;
      if (input.id) {
        const p = list.find((x) => x.id === input.id);
        if (!p) throw new UserError("This product no longer exists.");
        const before = [...p.images];
        const oldName = p.name;
        applyInput(c, input, p, changes);
        if (p.name !== oldName) p.slug = uniqueSlug(list, p.name, p.id);
        removeUnused(before.filter((i) => !p.images.includes(i)), c, changes);
      } else {
        const cat = category(c, input.category);
        const p = blank(nextId(list, cat), cat);
        applyInput(c, input, p, changes);
        p.slug = uniqueSlug(list, p.name);
        list.unshift(p);
      }
      id = input.id ?? list[0].id;
      return changes;
    },
    input.id ? "Product saved" : "Product added",
  );
  revalidatePath("/", "layout");
  return res.ok ? { ...res, data: { id } } : res;
}

export async function deleteProducts(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length) return { ok: false, error: "Nothing selected." };
  const res = await mutate(
    `delete ${ids.length} product(s)`,
    (c) => {
      const changes: Change[] = [];
      const gone = c.products.products.filter((p) => ids.includes(p.id));
      c.products.products = c.products.products.filter((p) => !ids.includes(p.id));
      removeUnused(gone.flatMap((p) => p.images), c, changes);
      return changes;
    },
    `Deleted ${ids.length} product${ids.length > 1 ? "s" : ""}`,
  );
  revalidatePath("/", "layout");
  return res;
}

export async function removeDemoProducts(): Promise<ActionResult> {
  await requireAdmin();
  const res = await mutate(
    "remove demo products",
    (c) => {
      const changes: Change[] = [];
      const gone = c.products.products.filter((p) => p.isDemo);
      if (!gone.length) throw new UserError("There are no demo products left.");
      c.products.products = c.products.products.filter((p) => !p.isDemo);
      removeUnused(gone.flatMap((p) => p.images), c, changes);
      return changes;
    },
    "Demo products removed",
  );
  revalidatePath("/", "layout");
  return res;
}

export interface BulkPatch {
  availability?: Availability;
  flag?: { key: FlagKey; value: boolean };
  category?: string;
  addTag?: string;
  removeTag?: string;
}

export async function bulkUpdate(ids: string[], patch: BulkPatch): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length) return { ok: false, error: "Nothing selected." };
  const res = await mutate(`bulk update ${ids.length} product(s)`, (c) => {
    const avail = patch.availability ? availability(patch.availability) : null;
    const flag = patch.flag && FLAGS.find((f) => f.key === patch.flag!.key);
    const cat = patch.category ? category(c, patch.category) : null;
    const add = patch.addTag ? cleanTags([patch.addTag])[0] : null;
    const remove = patch.removeTag ? cleanTags([patch.removeTag])[0] : null;
    for (const p of c.products.products) {
      if (!ids.includes(p.id)) continue;
      if (avail) p.availability = avail;
      if (flag) p[flag.key] = bool(patch.flag!.value);
      if (cat) p.category = cat;
      if (add && !p.tags.includes(add)) p.tags = [...p.tags, add];
      if (remove) p.tags = p.tags.filter((t) => t !== remove);
      p.updatedAt = today();
    }
  }, `Updated ${ids.length} product${ids.length > 1 ? "s" : ""}`);
  revalidatePath("/", "layout");
  return res;
}

export async function updatePrices(rows: { id: string; price: number; originalPrice: number | null }[]): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(rows) || !rows.length) return { ok: false, error: "No price changes." };
  const res = await mutate(`update prices of ${rows.length} product(s)`, (c) => {
    for (const r of rows) {
      const p = c.products.products.find((x) => x.id === r.id);
      if (!p) continue;
      try {
        Object.assign(p, pricePair(r.price, r.originalPrice));
      } catch (e) {
        throw new UserError(`${p.name}: ${(e as Error).message}`);
      }
      p.updatedAt = today();
    }
  }, `Prices updated for ${rows.length} product${rows.length > 1 ? "s" : ""}`);
  revalidatePath("/", "layout");
  return res;
}

export interface BulkNewItem {
  name: string;
  token: string;
  price?: number | string;
  originalPrice?: number | string | null;
}

export interface BulkCommon {
  category: string;
  price: number | string;
  originalPrice: number | string | null;
  availability: Availability;
  isNewArrival: boolean;
  description: string;
  fabric: string;
}

/** Many photos → one new product each, saved in a single commit. */
export async function createProductsBulk(items: BulkNewItem[], common: BulkCommon): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(items) || !items.length) return { ok: false, error: "Add at least one photo." };
  if (items.length > 60) return { ok: false, error: "Please add up to 60 products at a time." };
  const res = await mutate(`add ${items.length} products`, (c) => {
    const changes: Change[] = [];
    const cat = category(c, common.category);
    const created: RawProduct[] = [];
    items.forEach((item, i) => {
      const p = blank(nextId([...created, ...c.products.products], cat), cat);
      const name = text(item.name, `Photo ${i + 1} name`, 140, true);
      try {
        applyInput(
          c,
          {
            name,
            category: cat,
            price: item.price || common.price,
            originalPrice: item.price ? (item.originalPrice ?? null) : common.originalPrice,
            description: common.description,
            availability: common.availability,
            isNewArrival: common.isNewArrival,
            isTrending: false,
            isBestSeller: false,
            isFeatured: false,
            details: { fabric: common.fabric, length: "", occasion: "", care: "" },
            fabricType: "",
            colors: null,
            occasions: null,
            images: [{ token: item.token }],
          },
          p,
          changes,
        );
      } catch (e) {
        throw new UserError(`${name}: ${(e as Error).message}`);
      }
      p.slug = uniqueSlug([...created, ...c.products.products], p.name);
      created.push(p);
    });
    c.products.products.unshift(...created);
    return changes;
  }, `${items.length} product${items.length > 1 ? "s" : ""} added`);
  revalidatePath("/", "layout");
  return res;
}

// ---------------- drafts (Bulk upload v2) ----------------
export interface DraftInput {
  id: string;
  name: string;
  category: string;
  price: number | string | null;
  originalPrice: number | string | null;
  availability: Availability;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  tags: string[];
  description: string;
  fabricType: string;
  colors: string[] | null;
  occasions: string[] | null;
  aiSuggested: boolean;
  keywords?: string[];
}

const draftId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** New photos become drafts (not on the website). */
export async function createDrafts(items: { token: string; name: string }[], defaults: { category: string; oneProduct?: boolean }): Promise<ActionResult<{ drafts: Draft[] }>> {
  await requireAdmin();
  if (!Array.isArray(items) || !items.length) return { ok: false, error: "No photos." };
  if (items.length > 60) return { ok: false, error: "Up to 60 photos at a time." };
  let made: Draft[] = [];
  const res = await mutate(`add ${items.length} draft(s)`, (c) => {
    const changes: Change[] = [];
    if (c.drafts.drafts.length + items.length > 300) throw new UserError("Too many drafts – publish or delete some first.");
    const cat = c.categories.categories.some((x) => x.slug === defaults?.category) ? defaults.category : "";
    made = [];
    for (const [i, it] of items.entries()) {
      const id = draftId() + i;
      made.push({
        id,
        createdAt: today(),
        image: placeOne({ token: it.token }, "/images/products/new", id, `Photo ${i + 1}`, changes),
        name: text(it.name, `Photo ${i + 1} name`, 140),
        category: cat,
        price: null,
        originalPrice: null,
        availability: "in_stock",
        isNewArrival: true,
        isTrending: false,
        isBestSeller: false,
        isFeatured: false,
        tags: [],
        description: "",
        fabricType: "",
        colors: null,
        occasions: null,
        aiSuggested: false,
      });
    }
    if (defaults?.oneProduct && made.length > 1) {
      if (made.length > MAX_PHOTOS) throw new UserError(`One product can have up to ${MAX_PHOTOS} photos.`);
      const [first, ...rest] = made;
      first.morePhotos = rest.map((d) => d.image);
      if (!first.name) first.name = rest.find((d) => d.name)?.name ?? "";
      made = [first];
    }
    c.drafts.drafts.unshift(...made);
    return changes;
  }, defaults?.oneProduct && items.length > 1 ? `${items.length} photos saved as one product` : `${items.length} photo${items.length > 1 ? "s" : ""} saved as drafts`);
  revalidatePath("/", "layout");
  return res.ok ? { ...res, data: { drafts: made } } : res;
}

function cleanDraft(c: Content, d: Draft, input: DraftInput) {
  const n = input.name ? `“${String(input.name).slice(0, 40)}”` : "A draft";
  d.name = text(input.name, `${n} name`, 140);
  d.category = input.category && c.categories.categories.some((x) => x.slug === input.category) ? input.category : "";
  const price = input.price === null || input.price === "" ? null : money(input.price, `${n} price`, false);
  const mrp = input.originalPrice === null || input.originalPrice === "" ? null : money(input.originalPrice, `${n} MRP`, false);
  if (price != null && mrp != null && mrp <= price) throw new UserError(`${n}: MRP must be higher than the price – or leave it empty.`);
  d.price = price;
  d.originalPrice = mrp;
  d.availability = availability(input.availability);
  for (const f of FLAGS) d[f.key] = bool(input[f.key]);
  d.tags = cleanTags(input.tags);
  d.description = text(input.description, `${n} description`, 2000);
  d.fabricType = FABRICS.some((f) => f.label === input.fabricType) ? input.fabricType : "";
  d.colors = pickList(input.colors, COLORS.map((x) => x.slug)) ?? null;
  d.occasions = pickList(input.occasions, OCCASIONS.map((x) => x.slug)) ?? null;
  d.aiSuggested = bool(input.aiSuggested);
  const kw = Array.isArray(input.keywords) ? input.keywords.map((k) => text(k, "Keyword", 40)).filter(Boolean).slice(0, 8) : [];
  if (kw.length) d.keywords = kw;
  else delete d.keywords;
}

export async function saveDrafts(list: DraftInput[]): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(list) || !list.length) return { ok: false, error: "Nothing to save." };
  const res = await mutate(`update ${list.length} draft(s)`, (c) => {
    for (const input of list) {
      const d = c.drafts.drafts.find((x) => x.id === input.id);
      if (d) cleanDraft(c, d, input);
    }
  }, "Drafts saved");
  return res;
}

export async function deleteDrafts(ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length) return { ok: false, error: "Nothing selected." };
  const res = await mutate(`delete ${ids.length} draft(s)`, (c) => {
    const changes: Change[] = [];
    const gone = c.drafts.drafts.filter((d) => ids.includes(d.id));
    c.drafts.drafts = c.drafts.drafts.filter((d) => !ids.includes(d.id));
    removeUnused(gone.flatMap((d) => [d.image, ...(d.morePhotos ?? [])]), c, changes);
    return changes;
  }, `Deleted ${ids.length} draft${ids.length > 1 ? "s" : ""}`);
  return res;
}

const MAX_PHOTOS = 12;

/** Several drafts are photos of one product: keep the first draft (in the given order) and add the others' photos to it. */
export async function joinDrafts(list: DraftInput[], ids: string[]): Promise<ActionResult<{ draft: Draft }>> {
  await requireAdmin();
  if (!Array.isArray(ids) || ids.length < 2) return { ok: false, error: "Select 2 or more photos of the same product." };
  let joined: Draft | null = null;
  const res = await mutate(`join ${ids.length} drafts into one product`, (c) => {
    for (const input of Array.isArray(list) ? list : []) {
      const d = c.drafts.drafts.find((x) => x.id === input.id);
      if (d) cleanDraft(c, d, input);
    }
    const chosen = ids.map((id) => c.drafts.drafts.find((d) => d.id === id)).filter((d): d is Draft => !!d);
    if (chosen.length < 2) throw new UserError("These drafts no longer exist – please reload.");
    const [first, ...rest] = chosen;
    const photos = [first.image, ...(first.morePhotos ?? []), ...rest.flatMap((d) => [d.image, ...(d.morePhotos ?? [])])];
    if (photos.length > MAX_PHOTOS) throw new UserError(`One product can have up to ${MAX_PHOTOS} photos – you selected ${photos.length}.`);
    first.morePhotos = photos.slice(1);
    // fill what the first one is missing from the others – never overwrite
    for (const d of rest) {
      if (!first.name.trim() && d.name.trim()) first.name = d.name;
      if (first.price == null && d.price != null) (first.price = d.price), (first.originalPrice = d.originalPrice);
      if (!first.category && d.category) first.category = d.category;
      if (!first.description.trim() && d.description.trim()) first.description = d.description;
      first.tags = [...new Set([...first.tags, ...d.tags])].slice(0, 15);
    }
    const gone = new Set(rest.map((d) => d.id));
    c.drafts.drafts = c.drafts.drafts.filter((d) => !gone.has(d.id));
    joined = structuredClone(first);
  }, `${ids.length} photos joined into one product`);
  return res.ok && joined ? { ...res, data: { draft: joined } } : res;
}

/** Undo a join: every extra photo becomes its own draft again. */
export async function splitDraft(id: string): Promise<ActionResult<{ drafts: Draft[] }>> {
  await requireAdmin();
  let out: Draft[] = [];
  const res = await mutate("separate draft photos", (c) => {
    const i = c.drafts.drafts.findIndex((d) => d.id === id);
    const d = c.drafts.drafts[i];
    if (!d?.morePhotos?.length) throw new UserError("This draft has only one photo.");
    const extra = d.morePhotos.map((image, j): Draft => ({
      ...structuredClone(d),
      id: draftId() + j,
      image,
      name: "",
      price: null,
      originalPrice: null,
      description: "",
      aiSuggested: false,
    }));
    for (const x of extra) delete x.morePhotos;
    delete d.morePhotos;
    c.drafts.drafts.splice(i + 1, 0, ...extra);
    out = [structuredClone(d), ...extra];
  }, "Photos separated");
  return res.ok ? { ...res, data: { drafts: out } } : res;
}

/** Save the latest edits, then move the chosen drafts onto the website. */
export async function publishDrafts(list: DraftInput[], ids: string[]): Promise<ActionResult> {
  await requireAdmin();
  if (!Array.isArray(ids) || !ids.length) return { ok: false, error: "Select drafts to publish." };
  const res = await mutate(`publish ${ids.length} product(s)`, (c) => {
    const changes: Change[] = [];
    for (const input of Array.isArray(list) ? list : []) {
      const d = c.drafts.drafts.find((x) => x.id === input.id);
      if (d) cleanDraft(c, d, input);
    }
    const chosen = c.drafts.drafts.filter((d) => ids.includes(d.id));
    if (!chosen.length) throw new UserError("These drafts no longer exist – please reload.");
    const problems = chosen
      .map((d) => {
        const miss = [!d.name.trim() && "name", d.price == null && "price", !d.category && "category"].filter(Boolean);
        return miss.length ? `${d.name || "Untitled photo"}: add ${miss.join(", ")}` : "";
      })
      .filter(Boolean);
    if (problems.length) throw new UserError(`Not published – ${problems.slice(0, 4).join("; ")}${problems.length > 4 ? ` and ${problems.length - 4} more` : ""}.`);
    const created: RawProduct[] = [];
    for (const d of chosen) {
      const p = blank(nextId([...created, ...c.products.products], d.category), d.category);
      applyInput(
        c,
        {
          name: d.name,
          category: d.category,
          price: d.price!,
          originalPrice: d.originalPrice,
          description: d.description,
          availability: d.availability,
          isNewArrival: d.isNewArrival,
          isTrending: d.isTrending,
          isBestSeller: d.isBestSeller,
          isFeatured: d.isFeatured,
          details: { fabric: d.fabricType, length: "", occasion: "", care: "" },
          fabricType: d.fabricType,
          colors: d.colors,
          occasions: d.occasions,
          images: [d.image, ...(d.morePhotos ?? [])].map((src) => ({ src })),
          tags: [...new Set([...d.tags, ...(d.keywords ?? []).map((k) => slugify(k))])].slice(0, 15),
        },
        p,
        changes,
      );
      p.slug = uniqueSlug([...created, ...c.products.products], p.name);
      created.push(p);
    }
    c.products.products.unshift(...created);
    c.drafts.drafts = c.drafts.drafts.filter((d) => !ids.includes(d.id));
    return changes;
  }, `${ids.length} product${ids.length > 1 ? "s" : ""} published`);
  revalidatePath("/", "layout");
  return res;
}
