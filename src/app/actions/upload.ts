"use server";

import { requireAdmin } from "@/lib/auth";
import { store, type ImageExt } from "@/lib/store";

const MAX_BYTES = 3_500_000;

function sniff(b: Uint8Array): ImageExt | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  const riff = String.fromCharCode(...b.slice(0, 4));
  const webp = String.fromCharCode(...b.slice(8, 12));
  if (riff === "RIFF" && webp === "WEBP") return "webp";
  return null;
}

/** Upload one (already resized) photo. It is stored until the form is saved. */
export async function stageImage(form: FormData): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, error: "No photo received." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Photo is too large even after resizing." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) return { ok: false, error: "Only JPG, PNG or WebP photos are supported." };
  try {
    return { ok: true, token: await store.stageImage(bytes, ext) };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Could not upload the photo. Please try again." };
  }
}
