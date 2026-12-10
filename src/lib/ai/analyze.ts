import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { aiConfig } from "./config";

/** What the AI returns. Everything is a suggestion – the owner reviews and edits before saving. */
export const SuggestionSchema = z.object({
  category: z.string().describe("One slug from the allowed category list"),
  title: z.string().describe("Short product name for an Indian ethnic-wear boutique, max 70 characters"),
  description: z.string().describe("2–3 warm, factual sentences describing only what is visible"),
  colors: z.array(z.string()).describe("Main colours, from the allowed colour list"),
  fabric: z.string().describe("Fabric from the allowed list ONLY if clearly recognisable in the photo, otherwise empty string"),
  fabricConfidence: z.enum(["high", "medium", "low"]),
  design: z.string().describe("Pattern / work, e.g. zari border, block print, embroidery; empty if unclear"),
  occasions: z.array(z.string()).describe("From the allowed occasion list"),
  tags: z.array(z.string()).describe("Up to 6 short lowercase tags"),
  keywords: z.array(z.string()).describe("Up to 8 search keywords customers might type"),
  placement: z.array(z.enum(["new-arrival", "trending", "best-seller", "featured", "festive", "special-offer"])).describe("Collections it would suit"),
  notes: z.string().describe("Anything uncertain the owner should check, or empty"),
});
export type Suggestion = z.infer<typeof SuggestionSchema>;

export interface AnalyzeContext {
  categories: { slug: string; name: string }[];
  colors: string[];
  fabrics: string[];
  occasions: string[];
}

const SYSTEM = `You help the owner of KRIDAAN Collections, a family boutique in India selling sarees, handlooms, dress materials and women's and kids ethnic wear, list products from photos.
Describe only what is visible in the photo. Do not invent prices, sizes, brand names, weave origins, certifications or care instructions.
Only name a fabric when it is clearly recognisable; when unsure, leave "fabric" empty and set fabricConfidence to "low".
Choose category, colours, fabric and occasions only from the allowed lists you are given.
Write in simple, warm English suitable for customers. No emojis, no superlatives like "best in the world".`;

export class AiError extends Error {}

export async function analyzeImage(image: { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" }, ctx: AnalyzeContext, hint: string): Promise<Suggestion> {
  if (!aiConfig.apiKey) throw new AiError("AI analysis is not set up on the server.");
  const client = new Anthropic({ apiKey: aiConfig.apiKey, timeout: 90_000, maxRetries: 2 });
  const lists = [
    `Allowed categories (slug: name): ${ctx.categories.map((c) => `${c.slug}: ${c.name}`).join("; ")}`,
    `Allowed colours: ${ctx.colors.join(", ")}`,
    `Allowed fabrics: ${ctx.fabrics.join(", ")}`,
    `Allowed occasions: ${ctx.occasions.join(", ")}`,
    hint ? `Owner's note about this product: ${hint}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  let res;
  try {
    res = await client.beta.messages.parse({
      model: aiConfig.model,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(SuggestionSchema) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
            { type: "text", text: `${lists}\n\nSuggest the product details for this photo.` },
          ],
        },
      ],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("The AI key on the server is not valid.");
    if (e instanceof Anthropic.RateLimitError) throw new AiError("The AI is busy right now. Please try again in a minute.");
    if (e instanceof Anthropic.BadRequestError) throw new AiError("The AI could not read this photo. Try a clearer JPG or PNG.");
    if (e instanceof Anthropic.APIError) throw new AiError("The AI service had a problem. Please try again.");
    throw new AiError("Could not reach the AI service. Check the internet connection.");
  }
  if (res.stop_reason === "refusal") throw new AiError("The AI could not describe this photo. Please fill in the details yourself.");
  if (!res.parsed_output) throw new AiError("The AI answer was incomplete. Please try again.");
  return res.parsed_output;
}
