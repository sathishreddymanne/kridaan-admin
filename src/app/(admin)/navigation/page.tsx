import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { pageOptions } from "@/lib/pages";
import { NavigationEditor } from "./NavigationEditor";

export const metadata = { title: "Menus" };

export default async function NavigationPage() {
  const c = await loadContent();
  return (
    <>
      <PageTitle title="Menus" sub="Links in the header and the footer." />
      <NavigationEditor key={JSON.stringify(c.navigation)} data={c.navigation} pages={pageOptions(c)} />
    </>
  );
}
