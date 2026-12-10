import { PageTitle } from "@/components/form";
import { categoryOptions, loadContent } from "@/lib/content";
import { aiStatus } from "@/lib/ai/config";
import { BulkDrafts } from "./BulkDrafts";

export const metadata = { title: "Bulk upload" };

export default async function BulkPage() {
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Bulk upload" sub="Photos become drafts. Fill in the details (one by one or for many at once), then publish the ones that are ready." />
      <BulkDrafts drafts={c.drafts.drafts} categories={categoryOptions(c)} aiEnabled={aiStatus().enabled} />
    </>
  );
}
