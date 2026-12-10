import { PageTitle } from "@/components/form";
import { categoryOptions, loadContent } from "@/lib/content";
import { pageOptions } from "@/lib/pages";
import { env } from "@/lib/env";
import { today } from "@/lib/ids";
import { OffersEditor, type OfferProduct } from "./OffersEditor";

export const metadata = { title: "Offers & promotions" };

export default async function OffersPage() {
  const c = await loadContent();
  const parent = new Map(c.categories.categories.map((x) => [x.slug, x.parent]));
  const products: OfferProduct[] = c.products.products.map((p) => ({
    id: p.id,
    name: p.name,
    path: [p.category, parent.get(p.category) ?? ""].filter(Boolean),
    price: p.price,
    mrp: p.originalPrice,
    soldOut: p.availability === "out_of_stock",
  }));
  return (
    <>
      <PageTitle title="Offers & promotions" sub="Discount tiles, offer banners and announcements – with start and end dates." />
      <OffersEditor
        key={JSON.stringify(c.promotions)}
        promotions={c.promotions.promotions}
        categories={categoryOptions(c).map((x) => ({ value: x.slug, label: x.name }))}
        products={products}
        pages={pageOptions(c)}
        today={today()}
        storefrontUrl={env.storefrontUrl}
      />
    </>
  );
}
