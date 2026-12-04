"use client";

import { LacquerNav } from "./lacquer-nav";

const links = [
  { href: "#overview", label: "Overview", color: "#9a78ff" },
  { href: "#components", label: "Components", color: "#3fb4ff" },
  { href: "#blocks", label: "Blocks", color: "#ff6a6a", badge: "New" },
  { href: "#changelog", label: "Changelog", color: "#7fe05a" },
];

export default function Demo() {
  return (
    <div
      style={{
        display: "grid",
        gap: 28,
        width: "100%",
        maxWidth: 760,
        paddingBottom: 12,
      }}
    >
      <LacquerNav
        brand={{ name: "Hovera", href: "#" }}
        links={links}
        onNavigate={(_, event) => event.preventDefault()}
        onSearch={() => {}}
        cta={{ label: "Get started", href: "#", onClick: () => {} }}
      />
      <LacquerNav
        tone="porcelain"
        accent="coral"
        aria-label="Porcelain example"
        brand={{ name: "Hovera", href: "#" }}
        links={links}
        defaultValue="#blocks"
        onNavigate={(_, event) => event.preventDefault()}
        onSearch={() => {}}
        cta={{ label: "Get started" }}
      />
    </div>
  );
}
