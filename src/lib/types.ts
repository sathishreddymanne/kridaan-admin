/** Shapes of the storefront's content/*.json files (kept in sync with kridaan-collections/src/types/catalog.ts). */
export type Availability = "in_stock" | "limited" | "out_of_stock";

export const AVAILABILITY: { value: Availability; label: string }[] = [
  { value: "in_stock", label: "In stock" },
  { value: "limited", label: "Only a few left" },
  { value: "out_of_stock", label: "Sold out" },
];

export const FLAGS = [
  { key: "isNewArrival", label: "New arrival" },
  { key: "isTrending", label: "Trending" },
  { key: "isBestSeller", label: "Best seller" },
  { key: "isFeatured", label: "Featured on home" },
] as const;
/** ready-made product tags (owners can also type their own) */
export const TAG_PRESETS = [
  { value: "festive", label: "Festive collection" },
  { value: "special-offer", label: "Special offer" },
  { value: "wedding", label: "Wedding" },
  { value: "wholesale", label: "Wholesale available" },
] as const;

export type FlagKey = (typeof FLAGS)[number]["key"];

export interface ProductDetails {
  fabric?: string;
  length?: string;
  occasion?: string;
  care?: string;
  [key: string]: string | undefined;
}

export interface RawProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  originalPrice: number | null;
  description: string;
  images: string[];
  availability: Availability;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  details: ProductDetails;
  tags: string[];
  fabricType?: string;
  colors?: string[];
  occasions?: string[];
  isDemo?: boolean;
  /** manual display order (lower first) */
  sortOrder?: number | null;
  createdAt: string;
  updatedAt: string;
  [extra: string]: unknown;
}

export interface ProductsFile {
  $schema?: string;
  version: number;
  updatedAt: string;
  products: RawProduct[];
}

export interface Category {
  slug: string;
  name: string;
  /** null = top level; otherwise the parent's slug (two levels only) */
  parent: string | null;
  order: number;
  enabled: boolean;
  tagline: string;
  description: string;
  image: string | null;
}

export interface CategoriesFile {
  $schema?: string;
  version: number;
  categories: Category[];
}

export interface Link {
  label: string;
  href: string;
}

export interface HeroSlide {
  id: string;
  enabled: boolean;
  start?: string | null;
  end?: string | null;
  eyebrow: string;
  title: string;
  text: string;
  cta: Link;
  secondaryCta?: Link;
  image: string;
  mobileImage: string;
  photo?: boolean;
}

export interface FeaturedCard {
  title: string;
  subtitle: string;
  href: string;
  image: string;
}

export interface CollectionDef {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  rule: Record<string, string>;
}

export interface CollectionsFile {
  $schema?: string;
  version: number;
  affordablePriceLimit: number;
  collections: CollectionDef[];
}

export interface BannersFile {
  version: number;
  slides: HeroSlide[];
}

export interface ProductSource {
  collection: string | null;
  category: string | null;
  tag: string | null;
  productIds: string[];
}

export interface Testimonial {
  name: string;
  place: string;
  text: string;
}

export const SECTION_TYPES = ["hero", "categories", "offers", "featured", "products", "promotions", "affordable", "about", "testimonials", "contact"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export interface HomeSection {
  id: string;
  type: SectionType;
  enabled: boolean;
  eyebrow: string;
  title: string;
  text: string;
  background: "plain" | "tinted";
  style?: "strip" | "arches";
  tabs?: string[];
  /** names shown on the big tabs (blank = category name) */
  tabLabels?: string[];
  /** name of the first big tab (default "All") */
  allLabel?: string;
  cards?: FeaturedCard[];
  source?: ProductSource;
  limit?: number;
  link?: string;
  items?: Testimonial[];
  /** photo of the "Affordable collection" block (empty = the standard picture) */
  image?: string;
}

export interface HomepageFile {
  version: number;
  sections: HomeSection[];
}

export interface AnnouncementMessage {
  id: string;
  enabled: boolean;
  text: string;
  href: string;
  start: string | null;
  end: string | null;
}

export const ANNOUNCEMENT_STYLES = [
  { value: "maroon", label: "Maroon (dark)", bg: "#22040a", fg: "#fbf7f0" },
  { value: "gold", label: "Gold", bg: "#efd283", fg: "#22040a" },
  { value: "ivory", label: "Ivory", bg: "#f6efe3", fg: "#5e0a19" },
  { value: "green", label: "Green", bg: "#065f46", fg: "#fbf7f0" },
  { value: "black", label: "Black", bg: "#171717", fg: "#fbf7f0" },
] as const;
export type AnnouncementStyle = (typeof ANNOUNCEMENT_STYLES)[number]["value"];

export interface AnnouncementsFile {
  version: number;
  enabled: boolean;
  style: AnnouncementStyle;
  rotateSeconds: number;
  messages: AnnouncementMessage[];
}

export const PLACEMENTS = [
  { value: "tiles", label: "Offer tiles (under the top banner)" },
  { value: "announcement", label: "Announcement bar (top strip)" },
  { value: "home-banner", label: "Home page – “Special Offers” section" },
  { value: "category-top", label: "Top of category pages" },
] as const;
export type Placement = (typeof PLACEMENTS)[number]["value"];

export interface Promotion {
  id: string;
  enabled: boolean;
  title: string;
  subtitle: string;
  discount: number | null;
  image: string | null;
  target: { categories: string[]; productIds: string[]; minDiscount: number | null; maxPrice: number | null };
  placements: Placement[];
  start: string | null;
  end: string | null;
  hideWhenExpired: boolean;
  link?: string;
  createdAt?: string;
}

export interface PromotionsFile {
  version: number;
  promotions: Promotion[];
}

export interface NavigationFile {
  version: number;
  header: Link[];
  footer: { collections: Link[]; help: Link[] };
}

export const THEMES = [
  { value: "maroon-gold", label: "Maroon & gold (original)", swatch: ["#5e0a19", "#e2b85a"] },
  { value: "emerald-gold", label: "Emerald & gold", swatch: ["#0a4a3c", "#e2b85a"] },
  { value: "navy-gold", label: "Navy & gold", swatch: ["#14234f", "#e2b85a"] },
  { value: "plum-rose", label: "Plum & gold", swatch: ["#4d1040", "#e2b85a"] },
] as const;
export type Theme = (typeof THEMES)[number]["value"];

export interface AppearanceFile {
  version: number;
  theme: Theme;
  headerStyle: "velvet" | "plain";
  logoSubtitle?: string;
  logo?: string | null;
  footerNote: string;
}

export interface SiteFile {
  $schema?: string;
  version: number;
  _readme?: string;
  brand: { name: string; tagline: string; description: string; logo: string };
  contact: { whatsappNumber: string; phone: string; email: string };
  address: { line1: string; line2: string; area: string; city: string; state: string; pincode: string; country: string; mapUrl: string };
  businessHours: string;
  /** round button in the bottom corner of the website (default: call) */
  floatingButton?: FloatingButton;
  social: { instagram: string; facebook: string; youtube: string };
}
export const FLOATING_BUTTONS = ["call", "whatsapp", "both", "none"] as const;
export type FloatingButton = (typeof FLOATING_BUTTONS)[number];

/** Products waiting in Bulk upload – NOT shown on the website until published. */
export interface Draft {
  id: string;
  createdAt: string;
  image: string;
  /** more photos of the same product (joined in Bulk upload) */
  morePhotos?: string[];
  name: string;
  category: string;
  price: number | null;
  originalPrice: number | null;
  availability: Availability;
  isNewArrival: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isFeatured: boolean;
  tags: string[];
  description: string;
  fabricType: string;
  colors: string[] | null;
  occasions: string[] | null;
  /** true when some fields came from "Analyze with AI" and were not yet reviewed */
  aiSuggested: boolean;
  keywords?: string[];
}

export interface DraftsFile {
  version: number;
  drafts: Draft[];
}

export interface Content {
  products: ProductsFile;
  categories: CategoriesFile;
  collections: CollectionsFile;
  site: SiteFile;
  homepage: HomepageFile;
  banners: BannersFile;
  announcements: AnnouncementsFile;
  promotions: PromotionsFile;
  navigation: NavigationFile;
  appearance: AppearanceFile;
  drafts: DraftsFile;
}

export type ActionResult<T = undefined> = { ok: true; message: string; data?: T } | { ok: false; error: string };
