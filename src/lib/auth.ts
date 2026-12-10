import "server-only";
import { timingSafeEqual, createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "./env";
import { SESSION_COOKIE, SESSION_DAYS, createSessionToken, verifySessionToken } from "./session";

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value, env.sessionSecret, env.password);
}

/** Call at the top of every server action / route handler. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/login");
}

export function passwordMatches(input: string): boolean {
  // hash both sides so lengths match and the comparison is constant-time
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(env.password).digest();
  return env.password.length >= 8 && timingSafeEqual(a, b);
}

export async function startSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionToken(env.sessionSecret, env.password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

// ---- simple login rate limit (per server instance) ----
const attempts = new Map<string, { count: number; until: number }>();
const WINDOW = 15 * 60_000;
const MAX_TRIES = 8;

export async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
}

export function loginBlocked(ip: string): boolean {
  const a = attempts.get(ip);
  return Boolean(a && a.until > Date.now() && a.count >= MAX_TRIES);
}

export function recordFailure(ip: string) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.until < now) attempts.set(ip, { count: 1, until: now + WINDOW });
  else a.count += 1;
}

export function clearFailures(ip: string) {
  attempts.delete(ip);
}
