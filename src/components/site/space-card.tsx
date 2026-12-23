import Image from "next/image";
import Link from "next/link";
import { spaceKinds, type SpaceMeta } from "@/registry/types";

/** A space as a wide still. Pointing at it fades to its second look. */
export function SpaceCard({ space, badge, eager }: { space: SpaceMeta; badge?: string; eager?: boolean }) {
  const kind = spaceKinds.find((k) => k.id === space.kind);
  return (
    <Link
      href={`/spaces/${space.slug}`}
      className="group block rounded-[22px] bg-surface p-1.5 ring-1 ring-line transition-[box-shadow] duration-200 hover:ring-line-strong"
    >
      <span className="relative block overflow-hidden rounded-[17px] ring-1 ring-line">
        {space.posters.slice(0, 2).map((poster, i) => (
          <Image
            key={poster.src}
            src={poster.src}
            alt={i ? "" : poster.alt}
            width={1440}
            height={900}
            sizes="(min-width: 1024px) 1000px, 100vw"
            priority={eager && i === 0}
            className={
              i
                ? "absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 ease-[var(--hv-ease-out)] group-hover:opacity-100 group-focus-visible:opacity-100"
                : "h-auto w-full"
            }
          />
        ))}
      </span>
      <span className="block px-3 pb-3 pt-4">
        <span className="flex items-center gap-2">
          <span className="text-[17px] font-medium tracking-[-0.015em] text-ink">{space.name}</span>
          {badge && <span className="rounded-full bg-accent/10 px-1.5 text-[10.5px] font-medium leading-[18px] text-accent">{badge}</span>}
          <span className="ml-auto text-[12.5px] text-ink-3">
            {kind?.one}, {space.screens.length} {space.screens.length === 1 ? "screen" : "screens"}
          </span>
        </span>
        <span className="mt-1 block max-w-[44rem] text-[14px] leading-relaxed text-ink-2">{space.description}.</span>
      </span>
    </Link>
  );
}
