"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** One loader per space. Each brings its own code and styles, only on its own page. */
const live: Record<string, ComponentType> = {
  quest: dynamic(() => import("@/components/spaces/quest/quest").then((m) => m.Quest), { ssr: false }),
};

export function SpaceLive({ slug }: { slug: string }) {
  const Space = live[slug];
  return Space ? <Space /> : null;
}
