import type { Metadata } from "next";
import { SpaceLive } from "@/components/site/space-live";
import { getSpace, spaces } from "@/registry/spaces";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return spaces.map((space) => ({ slug: space.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const space = getSpace((await params).slug);
  return space ? { title: space.name, description: `${space.description}.`, robots: { index: false } } : {};
}

/** A space on its own, with none of the site around it. Reached by a full page load, so its global styles never meet ours. */
export default async function LivePage({ params }: Props) {
  return <SpaceLive slug={(await params).slug} />;
}
