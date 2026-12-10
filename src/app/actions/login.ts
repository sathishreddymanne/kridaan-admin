"use server";

import { redirect } from "next/navigation";
import { clearFailures, clientKey, loginBlocked, passwordMatches, recordFailure, startSession } from "@/lib/auth";
import { configProblems } from "@/lib/env";

export async function login(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (configProblems().some((p) => p.startsWith("ADMIN_"))) return { error: "The admin is not set up yet (see .env.example)." };
  const ip = await clientKey();
  if (loginBlocked(ip)) return { error: "Too many attempts. Please wait 15 minutes and try again." };
  const password = String(form.get("password") ?? "");
  if (!passwordMatches(password)) {
    recordFailure(ip);
    await new Promise((r) => setTimeout(r, 700));
    return { error: "Wrong password." };
  }
  clearFailures(ip);
  await startSession();
  const next = String(form.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}
