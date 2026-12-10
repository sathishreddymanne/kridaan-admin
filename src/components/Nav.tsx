"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  FolderTree,
  ImagePlus,
  Images,
  IndianRupee,
  LayoutDashboard,
  LayoutList,
  Megaphone,
  Menu,
  Package,
  Palette,
  Rocket,
  Settings,
  Sparkles,
  TicketPercent,
} from "lucide-react";

export const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/products/bulk", label: "Bulk upload", icon: ImagePlus },
  { href: "/ai", label: "AI product assistant", icon: Sparkles },
  { href: "/pricing", label: "Prices", icon: IndianRupee },
  { href: "/categories", label: "Categories", icon: FolderTree },
  { href: "/content", label: "Website content", icon: LayoutList },
  { href: "/banners", label: "Banners", icon: Images },
  { href: "/offers", label: "Offers & promotions", icon: TicketPercent },
  { href: "/announcements", label: "Announcement bar", icon: Megaphone },
  { href: "/appearance", label: "Appearance", icon: Palette },
  { href: "/navigation", label: "Menus", icon: Menu },
  { href: "/business", label: "Contact & social", icon: Building2 },
  { href: "/publish", label: "Preview & publish", icon: Rocket },
  { href: "/settings", label: "Settings", icon: Settings },
];

function active(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/products") return path.startsWith("/products") && !path.startsWith("/products/bulk");
  return path.startsWith(href);
}

export function SideNav() {
  const path = usePathname();
  return (
    <nav className="-mx-1 flex flex-col gap-0.5 overflow-y-auto px-1" aria-label="Admin">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(path, href) ? "page" : undefined}
          className="flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-[0.9rem] text-cream-100 transition hover:bg-white/10 aria-[current=page]:bg-gold-400 aria-[current=page]:font-medium aria-[current=page]:text-maroon-900"
        >
          <Icon className="size-[1.15rem]" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function TabNav() {
  const path = usePathname();
  return (
    <nav className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2.5" aria-label="Admin">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(path, href) ? "page" : undefined}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/15 px-3 text-[0.8rem] text-cream-100 aria-[current=page]:border-gold-400 aria-[current=page]:bg-gold-400 aria-[current=page]:font-medium aria-[current=page]:text-maroon-900"
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
