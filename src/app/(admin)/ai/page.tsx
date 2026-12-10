import Link from "next/link";
import { Sparkles } from "lucide-react";
import { PageTitle } from "@/components/form";
import { categoryOptions, loadContent } from "@/lib/content";
import { aiStatus } from "@/lib/ai/config";
import { BulkDrafts } from "../products/bulk/BulkDrafts";

export const metadata = { title: "AI product assistant" };

export default async function AiPage() {
  const c = await loadContent();
  const ai = aiStatus();
  return (
    <>
      <PageTitle title="AI product assistant" sub="Upload photos and let AI suggest the name, category, description, colours and tags. You check everything before publishing." />
      {!ai.enabled ? (
        <div className="card space-y-2 text-sm">
          <p className="flex items-center gap-2 font-medium"><Sparkles className="size-4 text-gold-600" /> AI is not switched on</p>
          <p className="text-muted">
            This is optional – everything else works without it. To switch it on, the person who set up the admin adds an <code>ANTHROPIC_API_KEY</code> to the server settings (see README). The key stays on the server and is never shown in the browser.
          </p>
          <p>You can still add products from photos on <Link className="underline" href="/products/bulk">Bulk upload</Link>.</p>
        </div>
      ) : (
        <>
          <ul className="card mb-4 list-disc space-y-1 pl-8 text-sm text-muted">
            <li>AI only suggests – suggestions are marked <b>AI suggestion</b> and every field stays editable.</li>
            <li>Nothing is published automatically. Your original photos are not changed.</li>
            <li>Fabric is suggested only when it is clearly visible. Prices are never guessed.</li>
          </ul>
          <BulkDrafts drafts={c.drafts.drafts} categories={categoryOptions(c)} aiEnabled autoAi />
        </>
      )}
    </>
  );
}
