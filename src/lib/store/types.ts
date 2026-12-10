/** Site-relative paths, e.g. "content/products.json" or "public/images/products/kc-slk-001/1.webp". */
export type Change =
  | { path: string; text: string }
  | { path: string; staged: string }
  | { path: string; remove: true };

export interface Snapshot {
  /** commit sha (GitHub) or "local" */
  rev: string;
  readText(path: string): Promise<string | null>;
}

export type CommitResult = { ok: true; rev: string } | { ok: false; conflict: true };

export interface Store {
  mode: "github" | "local";
  /** human readable "where changes go" */
  target: string;
  snapshot(): Promise<Snapshot>;
  /** latest bytes of a file (used for image previews) */
  readFile(path: string): Promise<Uint8Array | null>;
  /** keep an uploaded image until the next commit; returns a token */
  stageImage(bytes: Uint8Array, ext: ImageExt): Promise<string>;
  commit(rev: string, message: string, changes: Change[]): Promise<CommitResult>;
  /** recent saves with their publishing state (newest first) */
  history(limit: number): Promise<SaveRecord[]>;
  /** rebuild the website from the latest saved content (GitHub: an empty commit) */
  republish(): Promise<void>;
}

export type PublishState = "publishing" | "published" | "failed" | "saved";

export interface SaveRecord {
  id: string;
  message: string;
  date: string;
  state: PublishState;
  /** link to the build log / deployment (GitHub & Vercel only) */
  url?: string;
}

export type ImageExt = "webp" | "jpg" | "png";

export const STAGED_TOKEN = /^(gh\.[0-9a-f]{40}|lc\.[0-9a-f-]{36})\.(webp|jpg|png)$/;

export function tokenExt(token: string): ImageExt {
  return token.slice(token.lastIndexOf(".") + 1) as ImageExt;
}

/** Only these parts of the storefront can ever be written by the admin. */
export function assertWritable(path: string) {
  const ok =
    /^content\/(products|categories|collections|site|homepage|banners|announcements|promotions|navigation|appearance|drafts)\.json$/.test(path) ||
    /^public\/images\/(products|banners|categories|promotions|brand)\/[a-z0-9][a-z0-9/_.-]*\.(webp|jpg|png)$/.test(path);
  if (!ok || path.includes("..") || path.includes("//")) throw new Error(`Refusing to write ${path}`);
}
