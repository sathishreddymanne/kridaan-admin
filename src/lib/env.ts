import "server-only";
import path from "node:path";

/** All admin settings come from environment variables (see .env.example). */
export const env = {
  password: process.env.ADMIN_PASSWORD ?? "",
  sessionSecret: process.env.ADMIN_SESSION_SECRET ?? "",
  githubToken: process.env.GITHUB_TOKEN ?? "",
  githubRepo: process.env.GITHUB_REPO ?? "",
  githubBranch: process.env.GITHUB_BRANCH || "main",
  githubSiteDir: (process.env.GITHUB_SITE_DIR ?? "").replace(/^\/+|\/+$/g, ""),
  localSitePath: path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.LOCAL_SITE_PATH || "../kridaan-collections"),
  storefrontUrl: (process.env.STOREFRONT_URL || "").replace(/\/+$/, ""),
};

export type StoreMode = "github" | "local";

export const storeMode: StoreMode = env.githubToken && env.githubRepo ? "github" : "local";

/** Problems that stop the admin from working, shown on the login page and dashboard. */
export function configProblems(): string[] {
  const problems: string[] = [];
  if (env.password.length < 8) problems.push("ADMIN_PASSWORD is missing or shorter than 8 characters.");
  if (env.sessionSecret.length < 32) problems.push("ADMIN_SESSION_SECRET is missing or shorter than 32 characters.");
  if (env.githubToken && !/^[\w.-]+\/[\w.-]+$/.test(env.githubRepo)) problems.push("GITHUB_REPO must look like owner/repository.");
  if (process.env.VERCEL && storeMode === "local") problems.push("On Vercel the admin needs GITHUB_TOKEN and GITHUB_REPO to save changes.");
  return problems;
}
