import Image from "next/image";
import Link from "next/link";
import { ExternalLink, LogOut } from "lucide-react";
import { SideNav, TabNav } from "@/components/Nav";
import { Toaster } from "@/components/toast";
import { logout } from "@/app/actions/site";
import { env, storeMode } from "@/lib/env";
import { requireAdmin } from "@/lib/auth";

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <Image src="/brand/kridaan-logo-mark.webp" alt="" width={643} height={410} className="h-9 w-auto" priority />
      <span className="leading-tight">
        <span className="block font-serif text-lg font-bold text-gold-300">Kridaan</span>
        <span className="block text-[0.62rem] tracking-[0.3em] text-cream-100 uppercase">Admin</span>
      </span>
    </Link>
  );
}

export default async function AdminLayout({ children }: LayoutProps<"/">) {
  await requireAdmin();
  const live = storeMode === "github";
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15rem_1fr]">
      {/* desktop sidebar */}
      <aside className="bg-velvet sticky top-0 hidden h-dvh flex-col gap-6 p-4 lg:flex">
        <Logo />
        <SideNav />
        <div className="mt-auto space-y-2 text-xs text-cream-100">
          <p className="rounded-lg bg-black/20 px-3 py-2">
            {live ? "Saving to the live website" : "Test mode – saving on this computer"}
          </p>
          {env.storefrontUrl && (
            <a href={env.storefrontUrl} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-2 px-3 hover:text-white">
              <ExternalLink className="size-4" /> View website
            </a>
          )}
          <form action={logout}>
            <button className="flex h-9 w-full items-center gap-2 px-3 hover:text-white">
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* phone header */}
      <header className="bg-velvet sticky top-0 z-30 px-4 pt-2.5 lg:hidden">
        <div className="mb-2.5 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            {env.storefrontUrl && (
              <a href={env.storefrontUrl} target="_blank" rel="noreferrer" className="flex size-10 items-center justify-center text-cream-100" title="View website">
                <ExternalLink className="size-5" />
              </a>
            )}
            <form action={logout}>
              <button className="flex size-10 items-center justify-center text-cream-100" title="Sign out" aria-label="Sign out">
                <LogOut className="size-5" />
              </button>
            </form>
          </div>
        </div>
        <TabNav />
      </header>

      <main className="min-w-0 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8">
        {!live && (
          <p className="mb-4 rounded-xl border border-gold-300 bg-gold-200/40 px-3 py-2 text-[0.8rem] text-ink">
            <b>Test mode:</b> changes are saved to the website files on this computer, not the live site.
          </p>
        )}
        <div className="mx-auto max-w-6xl">{children}</div>
        <Toaster />
      </main>
    </div>
  );
}
