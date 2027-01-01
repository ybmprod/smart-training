"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Print / Save As PDF" }: { label?: string }) {
  return (
    <button type="button" className="oj-btn oj-btn-primary oj-no-print" onClick={() => window.print()}>
      <Printer size={16} aria-hidden="true" /> {label}
    </button>
  );
}
