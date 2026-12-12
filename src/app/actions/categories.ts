"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { mutate, UserError } from "@/lib/content";
import { slugify } from "@/lib/facets";
import { removeUnused } from "@/lib/images";
import type { Change } from "@/lib/store";
import type { ActionResult } from "@/lib/types";
import { text } from "@/lib/validate";

/** Quick "add a category" from the product form. Returns the new category's web address (slug). */
export async function addCategory(input: { name: string; parent: string | null }): Promise<ActionResult<{ slug: string }>> {
  await requireAdmin();
  let slug = "";
  const res = await mutate(`add category ${String(input?.name ?? "").slice(0, 40)}`, (c) => {
    const name = text(input?.name, "Category name", 40, true);
    const list = c.categories.categories;
    if (list.length >= 60) throw new UserError("Up to 60 categories.");
    const parent = input?.parent ? String(input.parent) : null;
    if (parent) {
      const p = list.find((x) => x.slug === parent);
      if (!p) throw new UserError("That main category no longer exists – please reload the page.");
      if (p.parent) throw new UserError("Sub-categories can only be one level deep.");
    }
    const siblings = list.filter((x) => (x.parent ?? null) === parent);
    if (siblings.some((x) => x.name.trim().toLowerCase() === name.toLowerCase())) {
      throw new UserError(`“${name}” already exists there.`);
    }
    const base = slugify(name).slice(0, 30) || "category";
    slug = base;
    for (let i = 2; list.some((x) => x.slug === slug); i++) slug = `${base}-${i}`;
    list.push({
      slug,
      name,
      parent,
      order: Math.max(0, ...siblings.map((x) => x.order)) + 1,
      enabled: true,
      tagline: "",
      description: "",
      image: null,
    });
  }, "Category added");
  revalidatePath("/", "layout");
  return res.ok ? { ...res, data: { slug } } : res;
}

/** Delete one category – only when nothing on the website still uses it. */
export async function deleteCategory(slug: string): Promise<ActionResult> {
  await requireAdmin();
  const res = await mutate(`delete category ${String(slug).slice(0, 40)}`, (c) => {
    const list = c.categories.categories;
    const cat = list.find((x) => x.slug === slug);
    if (!cat) throw new UserError("This category no longer exists – please reload the page.");
    const name = cat.name;
    const subs = list.filter((x) => x.parent === slug);
    if (subs.length) throw new UserError(`“${name}” has sub-categories (${subs.map((s) => s.name).join(", ")}). Delete or move those first.`);
    const count = c.products.products.filter((p) => p.category === slug).length;
    if (count) throw new UserError(`“${name}” still has ${count} product(s). Move them to another category first.`);
    if (c.collections.collections.some((col) => col.rule?.category === slug)) throw new UserError(`“${name}” is used by a collection.`);
    if (c.homepage.sections.some((s) => s.source?.category === slug || s.tabs?.includes(slug))) {
      throw new UserError(`“${name}” is used on the home page. Change it in Website content first.`);
    }
    const rest = list.filter((x) => x.slug !== slug);
    if (!rest.some((x) => !x.parent && x.enabled)) throw new UserError("Keep at least one main category switched on.");
    c.categories.categories = rest;
    for (const p of c.promotions.promotions) p.target.categories = p.target.categories.filter((x) => x !== slug);
    const changes: Change[] = [];
    if (cat.image) removeUnused([cat.image], c, changes);
    return changes;
  }, "Category deleted");
  revalidatePath("/", "layout");
  return res;
}
