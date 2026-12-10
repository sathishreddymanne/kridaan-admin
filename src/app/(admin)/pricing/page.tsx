import { PageTitle } from "@/components/form";
import { categoryOptions, loadContent } from "@/lib/content";
import { PriceEditor } from "./PriceEditor";

export const metadata = { title: "Prices" };

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const { ids } = await searchParams;
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Prices" sub="Change one price, or select products and change many at once. Nothing is saved until you press Save." />
      <PriceEditor
        key={c.products.updatedAt}
        rows={c.products.products.map((p) => ({ id: p.id, name: p.name, category: p.category, image: p.images[0] ?? null, price: p.price, originalPrice: p.originalPrice }))}
        categories={categoryOptions(c)}
        preselect={typeof ids === "string" ? ids.split(",") : []}
      />
    </>
  );
}
