import Link from "next/link";
import { ImagePlus, Plus } from "lucide-react";
import { PageTitle } from "@/components/form";
import { categoryOptions, loadContent } from "@/lib/content";
import { ProductList } from "./ProductList";

export const metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const sp = await searchParams;
  const c = await loadContent();
  const rows = c.products.products.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    originalPrice: p.originalPrice,
    image: p.images[0] ?? null,
    availability: p.availability,
    isNewArrival: p.isNewArrival,
    isTrending: p.isTrending,
    isBestSeller: p.isBestSeller,
    isFeatured: p.isFeatured,
    isDemo: Boolean(p.isDemo),
  }));
  return (
    <>
      <PageTitle title="Products" sub={`${rows.length} products on the website`}>
        <Link href="/products/bulk" className="btn-outline"><ImagePlus className="size-4" /> Add many</Link>
        <Link href="/products/new" className="btn-primary"><Plus className="size-4" /> Add product</Link>
      </PageTitle>
      <ProductList
        rows={rows}
        categories={categoryOptions(c)}
        initialStock={typeof sp.stock === "string" ? sp.stock : ""}
      />
    </>
  );
}
