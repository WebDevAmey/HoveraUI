"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Site chrome for every page except /live, where a space has the whole window to itself. */
export function LibraryOnly({ children }: { children: ReactNode }) {
  return usePathname().startsWith("/live/") ? null : children;
}
