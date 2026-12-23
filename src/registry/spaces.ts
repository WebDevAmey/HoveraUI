import type { SpaceMeta } from "./types";

import quest from "@/components/spaces/quest/meta";

/** Every space, newest first. Add its loader to components/site/space-live.tsx too. */
export const spaces: SpaceMeta[] = [quest];

export function getSpace(slug: string): SpaceMeta | undefined {
  return spaces.find((space) => space.slug === slug);
}
