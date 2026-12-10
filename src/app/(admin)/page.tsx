import Link from "next/link";
import { Building2, Images, ImagePlus, IndianRupee, LayoutList, PackagePlus, Sparkles, TicketPercent, TriangleAlert } from "lucide-react";
import { PageTitle } from "@/components/form";
import { loadContent } from "@/lib/content";
import { configProblems, storeMode } from "@/lib/env";
import { store } from "@/lib/store";
import { RemoveDemoButton } from "./RemoveDemoButton";

export default async function Dashboard() {
  let error = "";
  let content: Awaited<ReturnType<typeof loadContent>> | null = null;
  try {
    content = await loadContent();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const problems = configProblems();
  const products = content?.products.products ?? [];
  const stat = (label: string, value: number, href?: string) => ({ label, value, href });
  const stats = [
    stat("Products", products.length, "/products"),
    stat("Sold out", products.filter((p) => p.availability === "out_of_stock").length, "/products?stock=out_of_stock"),
    stat("Only a few left", products.filter((p) => p.availability === "limited").length, "/products?stock=limited"),
    stat("On offer (with MRP)", products.filter((p) => p.originalPrice && p.originalPrice > p.price).length, "/pricing"),
  ];
  const demo = products.filter((p) => p.isDemo).length;
  const missing = content
    ? [
        !content.site.contact.phone && "phone number",
        !content.site.address.line1 && "shop address",
        !content.site.businessHours && "business hours",
      ].filter(Boolean)
    : [];

  const actions = [
    { href: "/products/new", label: "Add a product", icon: PackagePlus },
    { href: "/products/bulk", label: "Add many from photos", icon: ImagePlus },
    { href: "/pricing", label: "Change prices", icon: IndianRupee },
    { href: "/ai", label: "Describe a photo with AI", icon: Sparkles },
    { href: "/offers", label: "Offers & promotions", icon: TicketPercent },
    { href: "/banners", label: "Top banners", icon: Images },
    { href: "/content", label: "Home page sections", icon: LayoutList },
    { href: "/business", label: "Phone, address & hours", icon: Building2 },
  ];

  return (
    <>
      <PageTitle title="Dashboard" sub={`Changes are saved to ${store.target}`} />
      {(error || problems.length > 0) && (
        <div className="mb-5 rounded-2xl border border-maroon-100 bg-maroon-100/50 p-4 text-sm text-maroon-800">
          <p className="mb-1 flex items-center gap-2 font-medium"><TriangleAlert className="size-4" /> Setup needs attention</p>
          <ul className="list-disc pl-5">
            {problems.map((p) => <li key={p}>{p}</li>)}
            {error && <li>Could not read the website content: {error}</li>}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href ?? "#"} className="card block !p-4 transition hover:border-gold-400">
            <span className="block font-serif text-3xl font-bold text-maroon-800">{s.value}</span>
            <span className="text-sm text-muted">{s.label}</span>
          </Link>
        ))}
      </div>

      <h2 className="section-title mt-8 mb-3">What would you like to do?</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {actions.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="card flex min-h-24 flex-col justify-between gap-3 !p-4 transition hover:border-gold-400">
            <Icon className="size-6 text-gold-600" />
            <span className="text-[0.95rem] font-medium">{label}</span>
          </Link>
        ))}
      </div>

      {missing.length > 0 && (
        <div className="card mt-6 text-sm">
          <p>
            Your website still shows “To be updated” for: <b>{missing.join(", ")}</b>.{" "}
            <Link href="/business" className="font-medium text-maroon-700 underline">Add them now</Link>
          </p>
        </div>
      )}

      {demo > 0 && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <p className="font-medium">{demo} demo products are on the website</p>
            <p className="text-muted">They were added as examples. Remove them once your own products are added.</p>
          </div>
          <RemoveDemoButton count={demo} />
        </div>
      )}
      <p className="mt-8 text-xs text-muted">Mode: {storeMode === "github" ? "GitHub (live)" : "Local test"}</p>
    </>
  );
}
