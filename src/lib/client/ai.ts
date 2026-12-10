"use client";

import { analyzePhoto } from "@/app/actions/ai";
import { processImage } from "./images";

/** Shrink the photo (the original is not changed) and ask the server for suggestions. */
export async function suggestFor(photo: Blob, hint = "") {
  const small = await processImage(photo, { max: 1024 });
  const form = new FormData();
  form.set("file", small, "photo");
  if (hint) form.set("hint", hint);
  return analyzePhoto(form);
}
