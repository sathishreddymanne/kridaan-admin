import "server-only";
import { store, type Change } from "./store";
import type { ActionResult, Content } from "./types";

export const FILES = {
  products: "content/products.json",
  categories: "content/categories.json",
  collections: "content/collections.json",
  site: "content/site.json",
  homepage: "content/homepage.json",
  banners: "content/banners.json",
  announcements: "content/announcements.json",
  promotions: "content/promotions.json",
  navigation: "content/navigation.json",
  appearance: "content/appearance.json",
  /** admin-only: products waiting to be published (the website never reads this file) */
  drafts: "content/drafts.json",
} as const;

/** files that may not exist yet – created on the first save */
const OPTIONAL: Partial<Record<keyof typeof FILES, unknown>> = { drafts: { version: 1, drafts: [] } };

type Key = keyof typeof FILES;

async function readAll(snap: Awaited<ReturnType<typeof store.snapshot>>) {
  const keys = Object.keys(FILES) as Key[];
  const texts = await Promise.all(keys.map((k) => snap.readText(FILES[k])));
  const out = {} as Record<Key, unknown>;
  const raw = {} as Record<Key, string>;
  keys.forEach((k, i) => {
    const t = texts[i] ?? (OPTIONAL[k] ? stringify(OPTIONAL[k]) : null);
    if (t == null) {
      throw new Error(
        `${FILES[k]} was not found in ${store.target}. Run "node scripts/migrate-content-v2.mjs" in the website folder once (content v2).`,
      );
    }
    raw[k] = t;
    out[k] = JSON.parse(t);
  });
  return { content: out as unknown as Content, raw };
}

export async function loadContent(): Promise<Content> {
  return (await readAll(await store.snapshot())).content;
}

/** Thrown inside a mutation to show a friendly message to the admin. */
export class UserError extends Error {}

const stringify = (v: unknown) => JSON.stringify(v, null, 2) + "\n";

/**
 * Read the latest content, let `fn` change it, and save everything in ONE commit.
 * If somebody else saved in the meantime, it re-reads and tries again (max 3x).
 * `fn` may return extra file changes (uploaded images, deleted images).
 */
export async function mutate(
  message: string,
  fn: (c: Content) => Change[] | void | Promise<Change[] | void>,
  okMessage = "Saved",
): Promise<ActionResult> {
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const snap = await store.snapshot();
      const { content, raw } = await readAll(snap);
      const extra = (await fn(content)) ?? [];
      const changes: Change[] = [];
      for (const k of Object.keys(FILES) as Key[]) {
        if (k === "products" && stringify(content.products) !== stringify(JSON.parse(raw.products))) {
          content.products.updatedAt = new Date().toISOString();
        }
        const next = stringify(content[k]);
        if (next !== stringify(JSON.parse(raw[k]))) changes.push({ path: FILES[k], text: next });
      }
      changes.push(...extra);
      if (!changes.length) return { ok: true, message: "Nothing changed" };
      const res = await store.commit(snap.rev, `admin: ${message}`, changes);
      if (res.ok) {
        return {
          ok: true,
          message: store.mode === "github" ? `${okMessage}. The live website updates in about a minute.` : `${okMessage}.`,
        };
      }
    }
    return { ok: false, error: "Someone else saved at the same moment. Please try again." };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

/** Category choices for forms: "Sarees › Silk Sarees", in tree order. */
export function categoryOptions(c: Content): { slug: string; name: string; parent: string | null }[] {
  const all = [...c.categories.categories].sort((a, b) => a.order - b.order);
  const name = (slug: string) => all.find((x) => x.slug === slug)?.name ?? slug;
  return all
    .filter((x) => !x.parent)
    .flatMap((t) => [t, ...all.filter((x) => x.parent === t.slug)])
    .map((x) => ({ slug: x.slug, name: x.parent ? `${name(x.parent)} › ${x.name}` : x.name, parent: x.parent }));
}
