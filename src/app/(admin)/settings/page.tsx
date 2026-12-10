import { CheckCircle2, CircleAlert } from "lucide-react";
import { PageTitle } from "@/components/form";
import { configProblems, env, storeMode } from "@/lib/env";
import { aiStatus } from "@/lib/ai/config";

export const metadata = { title: "Settings" };

function Row({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  return (
    <li className="flex gap-3 py-3">
      {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-700" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />}
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </li>
  );
}

/** Read-only overview. Secrets are never shown – they live in server environment variables. */
export default function SettingsPage() {
  const problems = configProblems();
  const ai = aiStatus();
  return (
    <>
      <PageTitle title="Settings" sub="How the admin is connected. Passwords and keys are set on the server (see README) and are never shown here." />
      <ul className="card divide-y divide-cream-200 !py-1">
        <Row ok={!problems.length} title="Admin sign-in" text={problems.length ? problems.join(" ") : "Password and session key are set."} />
        <Row
          ok={storeMode === "github"}
          title={storeMode === "github" ? `Saving to GitHub – ${env.githubRepo} (${env.githubBranch})` : "Test mode – saving on this computer"}
          text={storeMode === "github" ? "Every save is a commit; the website rebuilds automatically on Vercel." : `Changes are written to ${env.localSitePath}. Set GITHUB_TOKEN and GITHUB_REPO to save to the live website.`}
        />
        <Row ok={Boolean(env.storefrontUrl)} title="Website address" text={env.storefrontUrl || "Set STOREFRONT_URL so “Preview website” buttons work."} />
        <Row ok={ai.enabled} title={ai.enabled ? `AI photo analysis – on (${ai.model})` : "AI photo analysis – off"} text={ai.enabled ? "“Analyze with AI” suggests product details from photos. Suggestions are never published automatically." : "Optional. Set ANTHROPIC_API_KEY on the server to turn on “Analyze with AI”. Everything else works without it."} />
      </ul>
    </>
  );
}
