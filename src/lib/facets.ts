/**
 * Shop filters: fabric, colour and occasion.
 *
 * Each product can set them explicitly in content/products.json:
 *   "fabricType": "Silk", "colors": ["maroon", "green"], "occasions": ["wedding", "festive"]
 * When a field is missing it is worked out from the existing text
 * (details.fabric, details.occasion and the colour words in the product name),
 * so the filters work for every product without extra data entry.
 */

export interface FacetOption {
  slug: string;
  label: string;
}

export interface ColorOption extends FacetOption {
  swatch: string;
}

// ---------- fabric ----------
const FABRIC_RULES: { label: string; test: (s: string) => boolean }[] = [
  { label: "Silk Cotton", test: (s) => /silk[- ]cotton/.test(s) || (/silk/.test(s) && /cotton/.test(s)) },
  { label: "Georgette", test: (s) => /georgette/.test(s) },
  { label: "Organza", test: (s) => /organza/.test(s) },
  { label: "Chiffon", test: (s) => /chiffon/.test(s) },
  { label: "Net", test: (s) => /\bnet\b/.test(s) },
  { label: "Rayon", test: (s) => /rayon/.test(s) },
  { label: "Jacquard", test: (s) => /jacquard/.test(s) },
  { label: "Pashmina", test: (s) => /pashmina|wool/.test(s) },
  { label: "Linen", test: (s) => /linen/.test(s) },
  { label: "Silk", test: (s) => /silk|pattu/.test(s) },
  { label: "Cotton", test: (s) => /cotton|lawn|kota|khadi/.test(s) },
];

export const FABRICS: FacetOption[] = FABRIC_RULES.map((r) => ({ slug: slugify(r.label), label: r.label }));

// ---------- occasion ----------
const OCCASION_RULES: { slug: string; label: string; re: RegExp }[] = [
  { slug: "wedding", label: "Wedding", re: /wedding|bridal|muhurtham|reception|engagement/ },
  { slug: "festive", label: "Festive", re: /festive|festival|onam|diwali|cultural|family function/ },
  { slug: "party", label: "Party", re: /party|cocktail|sangeet|birthday/ },
  { slug: "pooja", label: "Pooja & Temple", re: /pooja|puja|temple|ritual/ },
  { slug: "office", label: "Office", re: /office/ },
  { slug: "daily", label: "Daily wear", re: /daily|casual|college|summer|everyday/ },
];

export const OCCASIONS: FacetOption[] = OCCASION_RULES.map(({ slug, label }) => ({ slug, label }));

// ---------- colour ----------
const COLOR_RULES: (ColorOption & { re: RegExp })[] = [
  { slug: "red", label: "Red", swatch: "#c0182b", re: /\bred\b|crimson|scarlet/ },
  { slug: "maroon", label: "Maroon & Wine", swatch: "#6d0f1f", re: /maroon|wine|burgundy/ },
  { slug: "pink", label: "Pink", swatch: "#e0508a", re: /pink|rani|blush|magenta|rose/ },
  { slug: "orange", label: "Orange & Peach", swatch: "#f08a4b", re: /orange|coral|peach|saffron/ },
  { slug: "yellow", label: "Yellow", swatch: "#e9b62b", re: /yellow|mustard|turmeric|lemon/ },
  { slug: "green", label: "Green", swatch: "#2f8a4c", re: /green|emerald|mint|sage|teal|olive/ },
  { slug: "blue", label: "Blue", swatch: "#2d5fb3", re: /blue|indigo|navy|sky/ },
  { slug: "purple", label: "Purple", swatch: "#7a4fb0", re: /purple|lavender|violet|lilac/ },
  { slug: "white", label: "White & Cream", swatch: "#f4ecd8", re: /white|ivory|cream|off-white/ },
  { slug: "black", label: "Black", swatch: "#1f1a1c", re: /black/ },
  { slug: "gold", label: "Gold", swatch: "#c99a3a", re: /\bgold\b|champagne/ },
];

export const COLORS: ColorOption[] = COLOR_RULES.map(({ slug, label, swatch }) => ({ slug, label, swatch }));

// ---------- derivation ----------
export interface FacetSource {
  name: string;
  details: { fabric?: string; occasion?: string };
  fabricType?: unknown;
  colors?: unknown;
  occasions?: unknown;
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function stringList(v: unknown): string[] | null {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => slugify(x)) : null;
}

export function deriveFacets(p: FacetSource): { fabric: string | null; colors: string[]; occasions: string[] } {
  // fabric
  let fabric: string | null = null;
  if (typeof p.fabricType === "string" && p.fabricType.trim()) fabric = slugify(p.fabricType);
  else {
    const text = (p.details.fabric ?? "").toLowerCase();
    fabric = FABRIC_RULES.find((r) => r.test(text))?.label ?? null;
    fabric = fabric && slugify(fabric);
  }

  // colours: from the part of the name after the dash ("… – Maroon & Green Temple Border")
  const explicitColors = stringList(p.colors);
  const colourText = (p.name.split(/\s[–-]\s/).slice(1).join(" ") || p.name).toLowerCase();
  const colors = explicitColors ?? COLOR_RULES.filter((c) => c.re.test(colourText)).map((c) => c.slug);

  // occasions
  const explicitOcc = stringList(p.occasions);
  const occText = (p.details.occasion ?? "").toLowerCase();
  const occasions = explicitOcc ?? OCCASION_RULES.filter((o) => o.re.test(occText)).map((o) => o.slug);

  return { fabric, colors, occasions };
}
