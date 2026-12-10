"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { removeDemoProducts } from "@/app/actions/products";
import { StatusText, useSaver } from "@/components/form";

export function RemoveDemoButton({ count }: { count: number }) {
  const { pending, status, run } = useSaver();
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn-danger"
        disabled={pending}
        onClick={() => {
          if (confirm(`Remove all ${count} demo products and their photos from the website?`)) run(() => removeDemoProducts());
        }}
      >
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Remove demo products
      </button>
      <StatusText status={status} />
    </div>
  );
}
