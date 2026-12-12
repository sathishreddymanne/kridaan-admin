import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { pageOptions } from "@/lib/pages";
import { env } from "@/lib/env";
import { today } from "@/lib/ids";
import { BannersEditor } from "./BannersEditor";

export const metadata = { title: "Banners" };

export default async function BannersPage() {
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Banners" sub="Top sliding banners: one photo for phone and computer, order, on/off and dates." />
      <BannersEditor key={JSON.stringify(c.banners)} slides={c.banners.slides} pages={pageOptions(c)} today={today()} storefrontUrl={env.storefrontUrl} />
    </>
  );
}
