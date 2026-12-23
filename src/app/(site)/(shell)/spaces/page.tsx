import type { Metadata } from "next";
import { fresh } from "@/components/site/nav";
import { SpaceCard } from "@/components/site/space-card";
import { spaces } from "@/registry/spaces";
import { spaceKinds } from "@/registry/types";

export const metadata: Metadata = {
  title: "Spaces",
  description: "Whole workspaces, dashboards and screens, running live and ready to install.",
};

export default function SpacesIndex() {
  const groups = spaceKinds
    .map((kind) => ({ ...kind, items: spaces.filter((space) => space.kind === kind.id) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="max-w-[1120px]">
      <h1 className="display text-[clamp(40px,5.4vw,56px)]">Spaces</h1>
      <p className="mt-4 max-w-[34rem] text-[16.5px] leading-relaxed text-ink-2">
        Whole workspaces, dashboards and screens. Open one, use it for real, then take the source.
      </p>
      {groups.map((group, g) => (
        <section key={group.id} aria-labelledby={`kind-${group.id}`} className="pt-10">
          <h2 id={`kind-${group.id}`} className="mb-4 flex items-baseline gap-2 text-[15px] font-medium tracking-[-0.01em]">
            {group.label}
            <span className="text-[12.5px] font-normal tabular-nums text-ink-3">{group.items.length}</span>
          </h2>
          <ul className="grid gap-4">
            {group.items.map((space, i) => (
              <li key={space.slug}>
                <SpaceCard space={space} badge={fresh.has(space.slug) ? "New" : undefined} eager={g === 0 && i === 0} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
