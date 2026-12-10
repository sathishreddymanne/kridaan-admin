"use server";

import { requireAdmin } from "@/lib/auth";
import { store } from "@/lib/store";
import type { ActionResult } from "@/lib/types";

/** Build the website again from the latest saved content (e.g. after a failed build). */
export async function republish(): Promise<ActionResult> {
  await requireAdmin();
  if (store.mode !== "github") return { ok: true, message: "Test mode – the local website already shows the latest content." };
  try {
    await store.republish();
    return { ok: true, message: "Publishing started. It usually takes 1–2 minutes." };
  } catch (e) {
    console.error(e);
    return { ok: false, error: e instanceof Error ? e.message : "Could not start publishing." };
  }
}
