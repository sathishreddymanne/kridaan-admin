import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { AppearanceEditor } from "./AppearanceEditor";

export const metadata = { title: "Website appearance" };

export default async function AppearancePage() {
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Website appearance" sub="Colours, header, logo and footer – safe ready-made styles." />
      <AppearanceEditor key={JSON.stringify(c.appearance)} data={c.appearance} brandName={c.site.brand.name} />
    </>
  );
}
