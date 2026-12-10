"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CheckCircle2 } from "lucide-react";

let current: { id: number; text: string } | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** show a success message that survives the form re-loading after a save */
export function toast(text: string) {
  current = { id: Date.now(), text };
  emit();
}

export function Toaster() {
  const t = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
    () => null,
  );
  useEffect(() => {
    if (!t) return;
    const id = t.id;
    const timer = setTimeout(() => {
      if (current?.id === id) {
        current = null;
        emit();
      }
    }, 5000);
    return () => clearTimeout(timer);
  }, [t]);
  if (!t) return null;
  return (
    <div role="status" className="fixed inset-x-4 top-4 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-success px-4 py-3 text-sm text-white shadow-lg">
      <CheckCircle2 className="size-5 shrink-0" />
      {t.text}
    </div>
  );
}
