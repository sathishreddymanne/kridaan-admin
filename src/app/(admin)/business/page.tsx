import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { BusinessForm } from "./BusinessForm";

export const metadata = { title: "Contact & social" };

export default async function BusinessPage() {
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Contact & social" sub="Shown in the footer, contact page and WhatsApp buttons. Empty fields show “To be updated”." />
      <BusinessForm key={JSON.stringify(c.site)} site={c.site} />
    </>
  );
}
