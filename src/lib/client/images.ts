"use client";

import { stageImage } from "@/app/actions/upload";

/** preview URL for an image that is already on the site */
export const assetUrl = (src: string) => `/api/asset?p=${encodeURIComponent(src)}`;

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => {
        if (b && b.type === "image/webp") return resolve(b);
        // browsers without WebP encoding → JPEG
        canvas.toBlob((j) => (j ? resolve(j) : reject(new Error("Could not process photo"))), "image/jpeg", 0.86);
      },
      "image/webp",
      0.85,
    ),
  );
}

/**
 * Resize a photo in the browser before uploading (phone photos are 3–8 MB).
 * - fit: longest side at most `max` px
 * - cover: crop to exactly w×h (centred, or focused on `focusY` 0–1 from the top)
 */
export async function processImage(
  file: Blob,
  opts: { max: number } | { width: number; height: number; focusY?: number },
): Promise<Blob> {
  const img = await decode(file);
  const sw = img.width;
  const sh = img.height;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  if ("max" in opts) {
    const scale = Math.min(1, opts.max / Math.max(sw, sh));
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  } else {
    canvas.width = opts.width;
    canvas.height = opts.height;
    const scale = Math.max(opts.width / sw, opts.height / sh);
    const cw = opts.width / scale;
    const ch = opts.height / scale;
    const sx = (sw - cw) / 2;
    const sy = (sh - ch) * (opts.focusY ?? 0.5);
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, opts.width, opts.height);
  }
  if ("close" in img) img.close();
  return toBlob(canvas);
}

/** upload a processed photo; returns the token to send with the form */
export async function upload(blob: Blob): Promise<string> {
  const fd = new FormData();
  fd.append("file", new File([blob], blob.type === "image/webp" ? "photo.webp" : "photo.jpg", { type: blob.type }));
  const res = await stageImage(fd);
  if (!res.ok) throw new Error(res.error);
  return res.token;
}

/** local preview of a not-yet-saved photo */
export type Picked = { token: string; preview: string };
export type ImageValue = { src: string } | Picked;

export const toRef = (v: ImageValue) => ("token" in v ? { token: v.token } : { src: v.src });
export const previewOf = (v: ImageValue) => ("token" in v ? v.preview : assetUrl(v.src));
