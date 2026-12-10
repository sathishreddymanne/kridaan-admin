import { isAdmin } from "@/lib/auth";
import { store } from "@/lib/store";

const TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", svg: "image/svg+xml" };

/** Shows images from the storefront (GitHub or local) inside the admin. */
export async function GET(request: Request) {
  if (!(await isAdmin())) return new Response("Not signed in", { status: 401 });
  const p = new URL(request.url).searchParams.get("p") ?? "";
  const m = /^\/images\/[a-z0-9][a-z0-9/_.-]*\.(webp|jpg|jpeg|png|svg)$/i.exec(p);
  if (!m || p.includes("..")) return new Response("Bad path", { status: 400 });
  const bytes = await store.readFile(`public${p}`);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": TYPES[m[1].toLowerCase()],
      "Cache-Control": "private, max-age=300",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
