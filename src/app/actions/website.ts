"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { mutate, UserError } from "@/lib/content";
import { slugify } from "@/lib/facets";
import { placeOne, removeUnused, type ImageRef } from "@/lib/images";
import type { Change } from "@/lib/store";
import {
  ANNOUNCEMENT_STYLES,
  PLACEMENTS,
  SECTION_TYPES,
  THEMES,
  type ActionResult,
  type AnnouncementMessage,
  type Category,
  type Content,
  type FeaturedCard,
  type HeroSlide,
  type HomeSection,
  type Link,
  type Placement,
  type Promotion,
} from "@/lib/types";
import { bool, href, int, text } from "@/lib/validate";
import { today } from "@/lib/ids";

// ---------------- helpers ----------------
function allImages(c: Content): string[] {
  return [
    ...c.banners.slides.flatMap((h) => [h.image, h.mobileImage]),
    ...c.homepage.sections.flatMap((s) => [...(s.cards ?? []).map((f) => f.image), s.image ?? null]),
    ...c.categories.categories.map((x) => x.image),
    ...c.promotions.promotions.map((p) => p.image),
    c.appearance.logo ?? null,
  ].filter((x): x is string => Boolean(x));
}

/** "YYYY-MM-DD" or null */
function date(v: unknown, label: string): string | null {
  if (v == null || v === "") return null;
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new UserError(`${label} is not a valid date.`);
  return s;
}

function dates(start: unknown, end: unknown, label: string) {
  const s = date(start, `${label} start date`);
  const e = date(end, `${label} end date`);
  if (s && e && e < s) throw new UserError(`${label}: the end date is before the start date.`);
  return { start: s, end: e };
}

function optionalHref(v: unknown, label: string): string {
  return v == null || String(v).trim() === "" ? "" : href(v, label);
}

function links(v: unknown, label: string, max: number): Link[] {
  if (!Array.isArray(v)) return [];
  if (v.length > max) throw new UserError(`${label}: up to ${max} links.`);
  return v.map((l, i) => ({
    label: text(l?.label, `${label} ${i + 1} name`, 40, true),
    href: href(l?.href, `${label} ${i + 1} link`),
  }));
}

function uniqueId(base: string, taken: Set<string>): string {
  const b = slugify(base).slice(0, 30) || "item";
  let id = b;
  for (let i = 2; taken.has(id); i++) id = `${b}-${i}`;
  taken.add(id);
  return id;
}

const done = (r: ActionResult) => {
  revalidatePath("/", "layout");
  return r;
};

// ---------------- website content manager (home page sections) ----------------
export interface SectionInput extends Omit<HomeSection, "cards" | "image"> {
  cards?: { title: string; subtitle: string; href: string; image: ImageRef }[];
  /** affordable block photo; null = standard picture */
  image?: ImageRef | null;
}

export async function saveSections(input: SectionInput[]): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update home page sections", (c) => {
      if (!Array.isArray(input) || !input.length) throw new UserError("Nothing to save.");
      if (input.length > 30) throw new UserError("Up to 30 sections.");
      const changes: Change[] = [];
      const before = allImages(c);
      const categories = new Set(c.categories.categories.map((x) => x.slug));
      const collections = new Set(c.collections.collections.map((x) => x.slug));
      const productIds = new Set(c.products.products.map((p) => p.id));
      const ids = new Set<string>();

      c.homepage.sections = input.map((s, i): HomeSection => {
        if (!SECTION_TYPES.includes(s.type)) throw new UserError("Unknown section type – please reload the page.");
        const n = `Section ${i + 1}`;
        const id = s.id && /^[a-z0-9-]{1,40}$/.test(s.id) && !ids.has(s.id) ? (ids.add(s.id), s.id) : uniqueId(s.title || s.type, ids);
        const out: HomeSection = {
          id,
          type: s.type,
          enabled: bool(s.enabled),
          eyebrow: text(s.eyebrow, `${n} small heading`, 80),
          title: text(s.title, `${n} title`, 80),
          text: text(s.text, `${n} text`, 800),
          background: s.background === "tinted" ? "tinted" : "plain",
        };
        if (s.type === "categories") {
          out.style = s.style === "arches" ? "arches" : "strip";
          const raw = (Array.isArray(s.tabs) ? s.tabs : []).slice(0, 3);
          const labels = Array.isArray(s.tabLabels) ? s.tabLabels : [];
          const kept = raw.map((t, i) => ({ t, l: text(labels[i], `${n} tab ${i + 2} name`, 20) })).filter((x) => categories.has(x.t));
          out.tabs = kept.map((x) => x.t);
          if (kept.some((x) => x.l)) out.tabLabels = kept.map((x) => x.l);
          const all = text(s.allLabel, `${n} first tab name`, 20);
          if (all) out.allLabel = all;
        }
        if (s.type === "products") {
          const src = s.source ?? { collection: null, category: null, tag: null, productIds: [] };
          if (src.collection && !collections.has(src.collection)) throw new UserError(`${n}: unknown collection.`);
          if (src.category && !categories.has(src.category)) throw new UserError(`${n}: unknown category.`);
          const picked = (Array.isArray(src.productIds) ? src.productIds : []).filter((p) => productIds.has(p)).slice(0, 24);
          out.source = {
            collection: src.collection || null,
            category: src.category || null,
            tag: text(src.tag, `${n} tag`, 40).toLowerCase() || null,
            productIds: picked,
          };
          if (!out.title) throw new UserError(`${n}: please give the product row a title.`);
          out.limit = int(s.limit ?? 8, `${n} number of products`, 1, 24);
          out.link = optionalHref(s.link, `${n} “View all” link`);
        }
        if (s.type === "featured") {
          const cards = Array.isArray(s.cards) ? s.cards : [];
          if (cards.length > 6) throw new UserError("Up to 6 featured collection cards.");
          out.cards = cards.map((f, j): FeaturedCard => {
            const m = `Featured card ${j + 1}`;
            const title = text(f.title, `${m} title`, 60, true);
            return {
              title,
              subtitle: text(f.subtitle, `${m} small text`, 100),
              href: href(f.href, `${m} link`),
              image: placeOne(f.image, "/images/banners", `collection-${slugify(title).slice(0, 40) || "card"}`, `${m} photo`, changes),
            };
          });
        }
        if (s.type === "affordable" && s.image) {
          out.image = placeOne(s.image, "/images/banners", "affordable", `${n} photo`, changes);
        }
        if (s.type === "testimonials") {
          const items = Array.isArray(s.items) ? s.items : [];
          if (items.length > 12) throw new UserError("Up to 12 customer reviews.");
          out.items = items.map((t, j) => ({
            name: text(t.name, `Review ${j + 1} name`, 60, true),
            place: text(t.place, `Review ${j + 1} place`, 60),
            text: text(t.text, `Review ${j + 1} text`, 500, true),
          }));
        }
        return out;
      });
      removeUnused(before, c, changes);
      return changes;
    }, "Website sections saved"),
  );
}

// ---------------- hero banners ----------------
export interface SlideInput {
  id: string;
  enabled: boolean;
  start: string | null;
  end: string | null;
  eyebrow: string;
  title: string;
  text: string;
  cta: { label: string; href: string };
  secondaryCta: { label: string; href: string } | null;
  image: ImageRef;
  mobileImage: ImageRef;
  photo: boolean;
}

export async function saveBanners(input: SlideInput[]): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update banners", (c) => {
      const changes: Change[] = [];
      const before = allImages(c);
      if (!Array.isArray(input)) throw new UserError("Nothing to save.");
      if (input.length > 8) throw new UserError("Up to 8 banners.");
      const ids = new Set<string>();
      c.banners.slides = input.map((s, i): HeroSlide => {
        const n = `Banner ${i + 1}`;
        const title = text(s.title, `${n} title`, 80, true);
        const name = slugify(title).slice(0, 40) || "slide";
        // one photo for phones and computers (the website shows the same banner everywhere)
        const image = placeOne(s.image, "/images/banners", `hero-${name}`, `${n} photo`, changes);
        const slide: HeroSlide = {
          id: s.id && /^[a-z0-9-]{1,40}$/.test(s.id) && !ids.has(s.id) ? (ids.add(s.id), s.id) : uniqueId(`slide-${name}`, ids),
          enabled: bool(s.enabled),
          ...dates(s.start, s.end, n),
          eyebrow: text(s.eyebrow, `${n} small heading`, 60),
          title,
          text: text(s.text, `${n} text`, 300),
          cta: { label: text(s.cta?.label, `${n} button`, 40, true), href: href(s.cta?.href, `${n} button link`) },
          image,
          mobileImage: image,
        };
        if (s.secondaryCta?.label?.trim()) {
          slide.secondaryCta = { label: text(s.secondaryCta.label, `${n} second button`, 40, true), href: href(s.secondaryCta.href, `${n} second button link`) };
        }
        if (bool(s.photo)) slide.photo = true;
        return slide;
      });
      removeUnused(before, c, changes);
      return changes;
    }, "Banners saved"),
  );
}

// ---------------- announcement bar ----------------
export async function saveAnnouncements(input: {
  enabled: boolean;
  style: string;
  rotateSeconds: number | string;
  messages: AnnouncementMessage[];
}): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update announcement bar", (c) => {
      if (!ANNOUNCEMENT_STYLES.some((s) => s.value === input.style)) throw new UserError("Please choose a colour.");
      const msgs = Array.isArray(input.messages) ? input.messages : [];
      if (msgs.length > 10) throw new UserError("Up to 10 messages.");
      const ids = new Set<string>();
      c.announcements = {
        version: 1,
        enabled: bool(input.enabled),
        style: input.style as typeof c.announcements.style,
        rotateSeconds: int(input.rotateSeconds, "Seconds per message", 3, 15),
        messages: msgs.map((m, i) => ({
          id: m.id && /^[a-z0-9-]{1,40}$/.test(m.id) && !ids.has(m.id) ? (ids.add(m.id), m.id) : uniqueId(`msg-${i + 1}`, ids),
          enabled: bool(m.enabled),
          text: text(m.text, `Message ${i + 1}`, 120, true),
          href: optionalHref(m.href, `Message ${i + 1} link`),
          ...dates(m.start, m.end, `Message ${i + 1}`),
        })),
      };
    }, "Announcement bar saved"),
  );
}

// ---------------- offers & promotions ----------------
export interface PromotionInput extends Omit<Promotion, "image"> {
  image: ImageRef | null;
}

export async function savePromotions(input: PromotionInput[]): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update offers", (c) => {
      const changes: Change[] = [];
      const before = allImages(c);
      if (!Array.isArray(input)) throw new UserError("Nothing to save.");
      if (input.length > 30) throw new UserError("Up to 30 offers.");
      const categories = new Set(c.categories.categories.map((x) => x.slug));
      const productIds = new Set(c.products.products.map((p) => p.id));
      const old = new Map(c.promotions.promotions.map((p) => [p.id, p]));
      const ids = new Set<string>();
      c.promotions.promotions = input.map((p, i): Promotion => {
        const n = `Offer ${i + 1}`;
        const title = text(p.title, `${n} title`, 50, true);
        const id = p.id && /^[a-z0-9-]{1,40}$/.test(p.id) && !ids.has(p.id) ? (ids.add(p.id), p.id) : uniqueId(`offer-${title}`, ids);
        const discount = p.discount == null || (p.discount as unknown) === "" ? null : int(p.discount, `${n} discount`, 1, 90);
        const t = p.target ?? { categories: [], productIds: [], minDiscount: null, maxPrice: null };
        const placements = (Array.isArray(p.placements) ? p.placements : []).filter((x): x is Placement => PLACEMENTS.some((pl) => pl.value === x));
        const out: Promotion = {
          id,
          enabled: bool(p.enabled),
          title,
          subtitle: text(p.subtitle, `${n} small text`, 80),
          discount,
          image: p.image ? placeOne(p.image, "/images/promotions", id, `${n} photo`, changes) : null,
          target: {
            categories: (t.categories ?? []).filter((x) => categories.has(x)),
            productIds: (t.productIds ?? []).filter((x) => productIds.has(x)).slice(0, 200),
            minDiscount: t.minDiscount == null || (t.minDiscount as unknown) === "" ? null : int(t.minDiscount, `${n} minimum discount`, 1, 90),
            maxPrice: t.maxPrice == null || (t.maxPrice as unknown) === "" ? null : int(t.maxPrice, `${n} maximum price`, 1, 1000000),
          },
          placements,
          ...dates(p.start, p.end, n),
          hideWhenExpired: p.hideWhenExpired !== false,
          createdAt: old.get(id)?.createdAt ?? today(),
        };
        const link = optionalHref(p.link, `${n} custom link`);
        if (link) out.link = link;
        // honesty check: a "% OFF" badge must be backed by real prices
        if (discount && out.target.minDiscount == null) {
          out.target.minDiscount = discount;
        }
        return out;
      });
      removeUnused(before, c, changes);
      return changes;
    }, "Offers saved"),
  );
}

/** remove offers whose end date has passed */
export async function deleteExpiredPromotions(): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("remove expired offers", (c) => {
      const changes: Change[] = [];
      const before = allImages(c);
      const now = today();
      const keep = c.promotions.promotions.filter((p) => !p.end || p.end >= now);
      if (keep.length === c.promotions.promotions.length) throw new UserError("There are no expired offers.");
      c.promotions.promotions = keep;
      removeUnused(before, c, changes);
      return changes;
    }, "Expired offers removed"),
  );
}

// ---------------- navigation ----------------
export async function saveNavigation(input: { header: Link[]; footer: { collections: Link[]; help: Link[] } }): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update menus", (c) => {
      c.navigation = {
        version: 1,
        header: links(input.header, "Top menu link", 8),
        footer: {
          collections: links(input.footer?.collections, "Footer collection link", 10),
          help: links(input.footer?.help, "Footer help link", 10),
        },
      };
    }, "Menus saved"),
  );
}

// ---------------- appearance ----------------
export async function saveAppearance(input: {
  theme: string;
  headerStyle: string;
  logoSubtitle: string;
  logo: ImageRef | null;
  footerNote: string;
}): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update appearance", (c) => {
      const changes: Change[] = [];
      const before = allImages(c);
      const theme = THEMES.find((t) => t.value === input.theme);
      if (!theme) throw new UserError("Please choose a colour style.");
      c.appearance = {
        version: 1,
        theme: theme.value,
        headerStyle: input.headerStyle === "plain" ? "plain" : "velvet",
        logoSubtitle: text(input.logoSubtitle, "Word under the logo", 20),
        logo: input.logo ? placeOne(input.logo, "/images/brand", "logo-custom", "Logo", changes) : null,
        footerNote: text(input.footerNote, "Footer line", 80),
      };
      removeUnused(before, c, changes);
      return changes;
    }, "Appearance saved"),
  );
}

// ---------------- categories (tree) ----------------
export interface CategoryInput {
  /** existing slug, or "new:<anything>" for a new category */
  ref: string;
  name: string;
  /** ref of the main category, or null for a main category */
  parent: string | null;
  enabled: boolean;
  tagline: string;
  description: string;
  image: ImageRef | null;
}

export async function saveCategories(input: {
  categories: CategoryInput[];
  collections: { slug: string; name: string; tagline: string; description: string }[];
  affordablePriceLimit: number | string;
}): Promise<ActionResult> {
  await requireAdmin();
  return done(
    await mutate("update categories", (c) => {
      const changes: Change[] = [];
      const before = allImages(c);
      const list = Array.isArray(input.categories) ? input.categories : [];
      if (!list.length) throw new UserError("Keep at least one category.");
      if (list.length > 60) throw new UserError("Up to 60 categories.");
      const existing = new Map(c.categories.categories.map((x) => [x.slug, x]));
      const slugs = new Set<string>(existing.keys());
      // new categories get a web address from their name (fixed after that, so links keep working)
      const refToSlug = new Map<string, string>();
      const named = list.map((ci) => {
        const name = text(ci.name, "Category name", 40, true);
        let slug: string;
        if (typeof ci.ref === "string" && existing.has(ci.ref)) slug = ci.ref;
        else if (typeof ci.ref === "string" && ci.ref.startsWith("new:")) slug = uniqueId(name, slugs);
        else throw new UserError("Unknown category – please reload the page.");
        if (refToSlug.has(ci.ref)) throw new UserError("A category is listed twice – please reload the page.");
        refToSlug.set(ci.ref, slug);
        return { ...ci, name, slug };
      });
      const resolved = named.map((x) => {
        if (x.parent == null || x.parent === "") return { ...x, parent: null as string | null };
        const parent = refToSlug.get(x.parent);
        if (!parent) throw new UserError(`${x.name}: its main category no longer exists.`);
        return { ...x, parent };
      });
      const bySlug = new Map(resolved.map((x) => [x.slug, x]));
      for (const x of resolved) {
        if (x.parent === x.slug) throw new UserError(`${x.name} cannot be inside itself.`);
        if (x.parent && bySlug.get(x.parent)!.parent) throw new UserError(`${x.name}: sub-categories can only be one level deep.`);
      }
      const kept = new Set(resolved.map((x) => x.slug));
      // deleting: only when nothing uses the category
      for (const slug of existing.keys()) {
        if (kept.has(slug)) continue;
        const name = existing.get(slug)!.name;
        const count = c.products.products.filter((p) => p.category === slug).length;
        if (count) throw new UserError(`“${name}” still has ${count} product(s). Move them to another category first.`);
        if (c.collections.collections.some((col) => col.rule?.category === slug)) throw new UserError(`“${name}” is used by a collection.`);
        if (c.homepage.sections.some((s) => s.source?.category === slug || s.tabs?.includes(slug))) {
          throw new UserError(`“${name}” is used on the home page (Website Content). Change that section first.`);
        }
        for (const p of c.promotions.promotions) p.target.categories = p.target.categories.filter((x) => x !== slug);
      }
      const order = new Map<string | null, number>();
      c.categories.categories = resolved.map((ci): Category => {
        const next = (order.get(ci.parent ?? null) ?? 0) + 1;
        order.set(ci.parent ?? null, next);
        return {
          slug: ci.slug,
          name: ci.name,
          parent: ci.parent || null,
          order: next,
          enabled: bool(ci.enabled),
          tagline: text(ci.tagline, `${ci.name} short line`, 80),
          description: text(ci.description, `${ci.name} description`, 600),
          image: ci.image ? placeOne(ci.image, "/images/categories", ci.slug, `${ci.name} photo`, changes) : null,
        };
      });
      if (!c.categories.categories.some((x) => !x.parent && x.enabled)) throw new UserError("Keep at least one main category switched on.");

      for (const ci of input.collections ?? []) {
        const col = c.collections.collections.find((x) => x.slug === ci.slug);
        if (!col) continue;
        col.name = text(ci.name, "Collection name", 50, true);
        col.tagline = text(ci.tagline, `${col.name} tagline`, 80);
        col.description = text(ci.description, `${col.name} description`, 600);
      }
      c.collections.affordablePriceLimit = int(input.affordablePriceLimit, "Affordable price limit", 100, 100000);
      removeUnused(before, c, changes);
      return changes;
    }, "Categories saved"),
  );
}
