import "server-only";

/**
 * AI photo analysis is optional: it is on only when ANTHROPIC_API_KEY is set on the server.
 * The key is read here, on the server, and is never sent to the browser.
 */
export const aiConfig = {
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
  model: process.env.AI_MODEL || "claude-opus-5-5",
};

export function aiStatus() {
  return { enabled: aiConfig.apiKey.length > 20, model: aiConfig.model };
}
