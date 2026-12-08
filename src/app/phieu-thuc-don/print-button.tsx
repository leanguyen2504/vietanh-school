"use client";

import { Printer } from "lucide-react";
import { btn } from "@/components/ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={btn("primary")}>
      <Printer className="h-4 w-4" /> In / Lưu PDF
    </button>
  );
}
