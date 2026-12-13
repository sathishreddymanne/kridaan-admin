import "server-only";
import { STAGED_TOKEN, tokenExt, type Change } from "./store";
import { UserError } from "./content";
import { imagePath } from "./validate";
import type { Content } from "./types";

/** what a form sends for an image: an existing site image, or a freshly uploaded one */
export type ImageRef = { src: string } | { token: string };

export const toRepoPath = (src: string) => `public${src}`;

/**
 * Resolve image refs: existing ones are kept, uploaded ones get a new path under `dir`
 * (e.g. "/images/products/kc-slk-001") and are added to `changes`.
 */
export function placeImages(refs: unknown, dir: string, label: string, changes: Change[]): string[] {
  if (!Array.isArray(refs)) throw new UserError(`${label}: invalid images`);
  const stamp = Date.now().toString(36);
  return refs.map((r, i) => {
    if (r && typeof r === "object" && "token" in r) {
      const token = String((r as { token: unknown }).token);
      if (!STAGED_TOKEN.test(token)) throw new UserError("An uploaded photo was not recognised – please upload it again.");
      const src = `${dir}/${stamp}-${i + 1}.${tokenExt(token)}`;
      changes.push({ path: toRepoPath(src), staged: token });
      return src;
    }
    return imagePath((r as { src?: unknown })?.src, label);
  });
}

export function placeOne(ref: unknown, dir: string, name: string, label: string, changes: Change[]): string {
  if (ref && typeof ref === "object" && "token" in ref) {
    const token = String((ref as { token: unknown }).token);
    if (!STAGED_TOKEN.test(token)) throw new UserError("An uploaded photo was not recognised – please upload it again.");
    const src = `${dir}/${name}-${Date.now().toString(36)}.${tokenExt(token)}`;
    changes.push({ path: toRepoPath(src), staged: token });
    return src;
  }
  return imagePath((ref as { src?: unknown })?.src, label);
}

function referenced(c: Content): Set<string> {
  const s = new Set<string>();
  c.products.products.forEach((p) => p.images.forEach((i) => s.add(i)));
  c.categories.categories.forEach((x) => x.image && s.add(x.image));
  c.banners.slides.forEach((h) => (s.add(h.image), s.add(h.mobileImage)));
  c.homepage.sections.forEach((x) => (x.cards?.forEach((f) => s.add(f.image)), x.image && s.add(x.image)));
  c.promotions.promotions.forEach((p) => p.image && s.add(p.image));
  if (c.appearance.logo) s.add(c.appearance.logo);
  c.drafts.drafts.forEach((d) => (s.add(d.image), d.morePhotos?.forEach((m) => s.add(m))));
  return s;
}

/** delete images that nothing uses any more (only inside folders the admin manages) */
export function removeUnused(candidates: string[], content: Content, changes: Change[]) {
  const used = referenced(content);
  const pending = new Set(changes.map((c) => c.path));
  for (const src of new Set(candidates)) {
    if (used.has(src)) continue;
    if (!/^\/images\/(products|banners|categories|promotions|brand)\/[a-z0-9][a-z0-9/_.-]*\.(webp|jpg|png)$/.test(src)) continue;
    if (pending.has(toRepoPath(src))) continue;
    changes.push({ path: toRepoPath(src), remove: true });
  }
}
