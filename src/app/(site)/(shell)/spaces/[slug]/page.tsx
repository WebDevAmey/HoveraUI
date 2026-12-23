import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CodeBlock } from "@/components/site/code-block";
import { github } from "@/components/site/nav";
import { SpacePreview } from "@/components/site/space-preview";
import { Toc } from "@/components/site/toc";
import { formatBytes, getSize, getSource } from "@/registry/source";
import { getSpace, spaces } from "@/registry/spaces";
import { spaceKinds } from "@/registry/types";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return spaces.map((space) => ({ slug: space.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const space = getSpace((await params).slug);
  if (!space) return {};
  return { title: space.name, description: `${space.description}.`, openGraph: { images: [space.posters[0].src] } };
}

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://hovera-ui.vercel.app";

const sections = [
  { id: "screens", label: "Screens" },
  { id: "try", label: "Things to try" },
  { id: "installation", label: "Installation" },
  { id: "files", label: "Files" },
  { id: "accessibility", label: "Accessibility" },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 pt-16" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-[20px] font-medium tracking-[-0.02em]">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Rows({ items }: { items: { name: string; description: string }[] }) {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {items.map((item) => (
        <div key={item.name} className="grid gap-1 py-3.5 sm:grid-cols-[180px_1fr]">
          <dt className="font-medium">{item.name}</dt>
          <dd className="max-w-[36rem] text-ink-2">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function SpacePage({ params }: Props) {
  const { slug } = await params;
  const space = getSpace(slug);
  if (!space) notFound();

  const files = getSource(slug).map((file) => ({ name: file.name, lines: file.code.trimEnd().split("\n").length }));
  const size = getSize(slug);
  const kind = spaceKinds.find((k) => k.id === space.kind);

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_168px] xl:gap-14">
      <article className="min-w-0 max-w-[1040px]">
        <nav aria-label="Breadcrumb" className="text-[13px] text-ink-3">
          <ol className="flex items-center gap-1.5">
            <li>
              <Link href="/spaces" className="transition-colors hover:text-ink">
                Spaces
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>{kind?.label}</li>
          </ol>
        </nav>
        <h1 className="display mt-5 text-[clamp(38px,5vw,52px)]">{space.name}</h1>
        <p className="mt-4 max-w-[36rem] text-[16.5px] leading-relaxed text-ink-2">{space.description}.</p>
        <p className="mt-5 text-[12.5px] text-ink-3">
          {files.length} files{size !== undefined && `, ${formatBytes(size)} gzip before packages`}
        </p>

        <section id="preview" className="scroll-mt-28 pt-10" aria-labelledby="preview-title">
          <h2 id="preview-title" className="sr-only">
            Preview
          </h2>
          <SpacePreview slug={slug} name={space.name} />
        </section>

        <Section id="screens" title="Screens">
          <Rows items={space.screens} />
        </Section>

        <Section id="try" title="Things to try">
          <Rows items={space.moments} />
        </Section>

        <Section id="installation" title="Installation">
          <p className="mb-4 max-w-[40rem] text-ink-2">
            This copies the whole folder into <code className="font-mono text-[13px] text-ink">components/spaces/{slug}/</code> and
            installs {space.dependencies.length} packages: {space.dependencies.join(", ")}.
          </p>
          <CodeBlock title="Terminal" lang="bash" code={`npx shadcn@latest add ${siteUrl}/r/${slug}.json`} />
          <p className="mb-4 mt-8 max-w-[40rem] text-ink-2">
            Give it a route of its own. It fills the window and styles the page around it, so it should not share one with other
            content.
          </p>
          <CodeBlock title={`app/${slug}/page.tsx`} code={space.usage} />
        </Section>

        <Section id="files" title="Files">
          <ul className="overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
            {files.map((file) => (
              <li key={file.name} className="border-t border-line first:border-t-0">
                <a
                  href={`${github}/blob/main/src/components/spaces/${slug}/${file.name}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-4 px-4 py-2.5 font-mono text-[12.5px] text-ink-2 transition-colors duration-150 hover:bg-raised hover:text-ink focus-visible:-outline-offset-2"
                >
                  <span className="truncate">{file.name}</span>
                  <span className="shrink-0 tabular-nums text-ink-3">{file.lines} lines</span>
                </a>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="accessibility" title="Accessibility">
          <ul className="max-w-[44rem] space-y-2.5 text-ink-2">
            {space.accessibility.map((note) => (
              <li key={note} className="flex gap-3">
                <span aria-hidden="true" className="mt-[0.7em] size-1 shrink-0 rounded-full bg-ink-3" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </Section>
      </article>
      <aside className="hidden xl:block">
        <div className="sticky top-[108px]">
          <Toc sections={sections} />
        </div>
      </aside>
    </div>
  );
}
