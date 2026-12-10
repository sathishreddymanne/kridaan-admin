import { notFound } from "next/navigation";
import { PageTitle } from "@/components/form";
import { ProductForm } from "@/components/ProductForm";
import { aiStatus } from "@/lib/ai/config";
import { categoryOptions, loadContent } from "@/lib/content";
import { env } from "@/lib/env";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/products/[id]">) {
  const { id } = await params;
  const { saved } = await searchParams;
  const c = await loadContent();
  const product = c.products.products.find((p) => p.id === id);
  if (!product) notFound();
  return (
    <>
      <PageTitle title="Edit product" sub={saved ? "Product added ✓" : product.name} />
      <ProductForm
        key={JSON.stringify(product)}
        product={product}
        categories={categoryOptions(c)}
        storefrontUrl={env.storefrontUrl}
        aiEnabled={aiStatus().enabled}
      />
    </>
  );
}
