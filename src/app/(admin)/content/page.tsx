import { PageTitle } from "@/components/form";
import { categoryOptions, loadContent } from "@/lib/content";
import { pageOptions } from "@/lib/pages";
import { env } from "@/lib/env";
import { SectionsEditor } from "./SectionsEditor";

export const metadata = { title: "Website content" };

export default async function ContentPage() {
  const c = await loadContent();
  const tags = [...new Set(c.products.products.flatMap((p) => p.tags ?? []))].sort();
  return (
    <>
      <PageTitle title="Website content" sub="Every section of the home page: show or hide, change the order, edit the words." />
      <SectionsEditor
        key={JSON.stringify(c.homepage)}
        sections={c.homepage.sections}
        pages={pageOptions(c)}
        categories={categoryOptions(c).map((x) => ({ value: x.slug, label: x.name }))}
        collections={c.collections.collections.map((x) => ({ value: x.slug, label: x.name }))}
        products={c.products.products.map((p) => ({ id: p.id, name: p.name }))}
        tags={tags}
        storefrontUrl={env.storefrontUrl}
      />
    </>
  );
}
