import "server-only";
import type { Content } from "./types";

/** Pages of the website, for "when tapped, open …" pickers. */
export function pageOptions(c: Content) {
  const name = (slug: string) => c.categories.categories.find((x) => x.slug === slug)?.name ?? slug;
  return [
    { href: "/shop", label: "Shop – all products" },
    ...c.collections.collections.map((x) => ({ href: `/collections/${x.slug}`, label: `Collection – ${x.name}` })),
    ...[...c.categories.categories]
      .sort((a, b) => (a.parent ?? a.slug).localeCompare(b.parent ?? b.slug) || (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || a.order - b.order)
      .map((x) => ({ href: `/category/${x.slug}`, label: `Category – ${x.parent ? `${name(x.parent)} › ` : ""}${x.name}` })),
    ...c.promotions.promotions.map((p) => ({ href: `/offers/${p.id}`, label: `Offer – ${p.discount ? `${p.discount}% ` : ""}${p.title}` })),
    { href: "/about", label: "About us" },
    { href: "/contact", label: "Contact" },
    { href: "/wishlist", label: "Wishlist" },
    { href: "/search", label: "Search" },
    { href: "/", label: "Home" },
  ];
}
