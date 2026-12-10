import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { pageOptions } from "@/lib/pages";
import { today } from "@/lib/ids";
import { AnnouncementsEditor } from "./AnnouncementsEditor";

export const metadata = { title: "Announcement bar" };

export default async function AnnouncementsPage() {
  const c = await loadContent();
  const promoCount = c.promotions.promotions.filter((p) => p.enabled && p.placements.includes("announcement")).length;
  return (
    <>
      <PageTitle title="Announcement bar" sub="The thin strip at the very top of every page." />
      <AnnouncementsEditor key={JSON.stringify(c.announcements)} data={c.announcements} pages={pageOptions(c)} today={today()} promoCount={promoCount} />
    </>
  );
}
