import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { CategoriesEditor } from "./CategoriesEditor";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const c = await loadContent();
  const counts: Record<string, number> = {};
  c.products.products.forEach((p) => (counts[p.category] = (counts[p.category] ?? 0) + 1));
  return (
    <>
      <PageTitle title="Categories" sub="Main categories, sub-categories, photos, order and on/off." />
      <CategoriesEditor
        key={JSON.stringify([c.categories, c.collections.collections, c.collections.affordablePriceLimit])}
        categories={[...c.categories.categories].sort((a, b) => a.order - b.order)}
        collections={c.collections.collections.map(({ slug, name, tagline, description }) => ({ slug, name, tagline, description }))}
        affordable={c.collections.affordablePriceLimit}
        counts={counts}
      />
    </>
  );
}
