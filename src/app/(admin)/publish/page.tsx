import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { env, storeMode } from "@/lib/env";
import { store, type SaveRecord } from "@/lib/store";
import { PublishPanel } from "./PublishPanel";

export const metadata = { title: "Preview & publish" };

export default async function PublishPage() {
  const live = storeMode === "github";
  let history: SaveRecord[] = [];
  let error = "";
  try {
    history = await store.history(15);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const c = await loadContent();
  const drafts = c.drafts.drafts.length;
  return (
    <>
      <PageTitle title="Preview & publish" sub={live ? "Every save is published to the live website automatically. Here you can see how it went." : "Test mode – changes are written to the website folder on this computer."} />
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <div className="card space-y-2 text-sm">
          <p className="font-medium">Preview</p>
          <p className="text-muted">Open the website to check your changes{live ? " once they show “Published”" : ""}.</p>
          {env.storefrontUrl ? (
            <a className="btn-outline btn-sm" href={env.storefrontUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Open website</a>
          ) : (
            <p className="text-xs text-muted">Set STOREFRONT_URL to get a button here.</p>
          )}
        </div>
        <div className="card space-y-2 text-sm">
          <p className="font-medium">Products waiting as drafts: {drafts}</p>
          <p className="text-muted">Drafts are not on the website until you publish them.</p>
          <Link className="btn-outline btn-sm" href="/products/bulk">Review drafts</Link>
        </div>
      </div>
      {error ? <p className="card text-sm text-maroon-700">Could not read the publishing status: {error}</p> : <PublishPanel history={history} live={live} />}
    </>
  );
}
