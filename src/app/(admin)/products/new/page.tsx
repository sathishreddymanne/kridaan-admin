import { PageTitle } from "@/components/form";
import { ProductForm } from "@/components/ProductForm";
import { aiStatus } from "@/lib/ai/config";
import { categoryOptions, loadContent } from "@/lib/content";
import { env } from "@/lib/env";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Add product" />
      <ProductForm product={null} categories={categoryOptions(c)} storefrontUrl={env.storefrontUrl}
        aiEnabled={aiStatus().enabled} />
    </>
  );
}
