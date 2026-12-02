"use client";

import { Printer } from "lucide-react";

export function PrintProfileButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white print:hidden hover:bg-deep-teal-hover"
    >
      <Printer className="size-4" />
      Print / Save as PDF
    </button>
  );
}
