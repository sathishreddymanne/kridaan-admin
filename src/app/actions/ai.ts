"use server";

import { requireAdmin } from "@/lib/auth";
import { aiStatus } from "@/lib/ai/config";
import { AiError, analyzeImage, type Suggestion } from "@/lib/ai/analyze";
import { categoryOptions, loadContent } from "@/lib/content";
import { COLORS, FABRICS, OCCASIONS } from "@/lib/facets";
import type { ActionResult } from "@/lib/types";

const MAX_BYTES = 1_500_000;
// a small per-server limit so a stuck page cannot run up the AI bill
const recent: number[] = [];
const PER_MINUTE = 20;

function sniff(b: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/**
 * "Analyze with AI": suggests product details for one (already resized) photo.
 * Nothing is saved or published here – the suggestions go back to the form.
 */
export async function analyzePhoto(form: FormData): Promise<ActionResult<Suggestion>> {
  await requireAdmin();
  if (!aiStatus().enabled) return { ok: false, error: "AI analysis is off. Add ANTHROPIC_API_KEY on the server to turn it on (see Settings)." };
  const now = Date.now();
  while (recent.length && recent[0] < now - 60_000) recent.shift();
  if (recent.length >= PER_MINUTE) return { ok: false, error: "Too many AI requests in a minute – please wait a moment." };

  const file = form.get("file");
  if (!(file instanceof File)) return { ok: false, error: "No photo received." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Photo is too large." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const mediaType = sniff(bytes);
  if (!mediaType) return { ok: false, error: "Only JPG, PNG or WebP photos are supported." };
  const hint = String(form.get("hint") ?? "").slice(0, 300);
  recent.push(now);

  try {
    const c = await loadContent();
    const cats = categoryOptions(c);
    const leaves = cats.filter((x) => x.parent || !cats.some((y) => y.parent === x.slug));
    const s = await analyzeImage(
      { data: bytes.toString("base64"), mediaType },
      {
        categories: leaves.map((x) => ({ slug: x.slug, name: x.name })),
        colors: COLORS.map((x) => x.slug),
        fabrics: FABRICS.map((x) => x.label),
        occasions: OCCASIONS.map((x) => x.slug),
      },
      hint,
    );
    // keep only values the website understands
    const clean: Suggestion = {
      ...s,
      category: leaves.some((x) => x.slug === s.category) ? s.category : "",
      title: s.title.slice(0, 120),
      description: s.description.slice(0, 1200),
      colors: s.colors.filter((x) => COLORS.some((y) => y.slug === x)),
      fabric: s.fabricConfidence !== "low" && FABRICS.some((y) => y.label === s.fabric) ? s.fabric : "",
      occasions: s.occasions.filter((x) => OCCASIONS.some((y) => y.slug === x)),
      tags: s.tags.map((t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).filter(Boolean).slice(0, 6),
      keywords: s.keywords.slice(0, 8).map((k) => k.slice(0, 40)),
    };
    return { ok: true, message: "Suggestions ready – please check them", data: clean };
  } catch (e) {
    if (e instanceof AiError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "AI analysis failed. Please try again." };
  }
}
