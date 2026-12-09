"use client";

import { useRef, useState } from "react";
import { GlazeNav, type GlazeNavLink } from "./glaze-nav";

const icon = (d: string) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const links: GlazeNavLink[] = [
  {
    label: "Product",
    items: [
      { label: "Editor", href: "#editor", description: "Write, review and ship in one place", icon: icon("M3 13l1-3.5L10.5 3 13 5.5 6.5 12zM9 4.5 11.5 7") },
      { label: "Automations", href: "#automations", description: "Rules that run while you sleep", icon: icon("M9 2 4 9h4l-1 5 5-7H8z") },
      { label: "Insights", href: "#insights", description: "See what moved and why", icon: icon("M3 13V8M8 13V3M13 13v-6") },
      { label: "Integrations", href: "#integrations", description: "Plug into the tools you use", icon: icon("M6 3v3M10 3v3M4.5 6h7v2.5a3.5 3.5 0 0 1-7 0zM8 12v2") },
    ],
  },
  {
    label: "Resources",
    items: [
      { label: "Docs", href: "#docs", description: "Guides and API reference", icon: icon("M4 2.5h5l3 3v8H4zM9 2.5v3h3") },
      { label: "Changelog", href: "#changelog", description: "Everything new, every week", icon: icon("M8 4.5V8l2.5 1.5M8 13.5a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11") },
    ],
  },
  { label: "Pricing", href: "#pricing" },
  { label: "Blog", href: "#blog" },
];

const mark = (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    <path d="M8 1.5c.5 2.9 1.6 4 4.5 4.5-2.9.5-4 1.6-4.5 4.5-.5-2.9-1.6-4-4.5-4.5 2.9-.5 4-1.6 4.5-4.5Zm4 8c.25 1.4.8 2 2.25 2.25-1.45.25-2 .85-2.25 2.25-.25-1.4-.8-2-2.25-2.25 1.45-.25 2-.85 2.25-2.25Z" />
  </svg>
);

export default function GlazeNavDemo() {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState("#pricing");
  const [searches, setSearches] = useState(0);

  return (
    <div
      ref={scroller}
      style={{
        position: "relative",
        width: "100%",
        height: 460,
        overflow: "auto",
        borderRadius: 14,
        background: "var(--hv-sunken)",
        overscrollBehavior: "contain",
      }}
    >
      <GlazeNav
        brand={{ label: "Lumen", mark }}
        links={links}
        active={active}
        onSearch={() => setSearches((n) => n + 1)}
        cta={{ label: "Get started", href: "#start" }}
        scrollContainer={scroller}
        progress
        onNavigate={(href, event) => {
          event.preventDefault();
          setActive(href);
        }}
      />

      <div style={{ maxWidth: 560, margin: "0 auto", padding: "56px 24px 80px", color: "var(--hv-ink-2)" }}>
        <p style={{ margin: 0, fontSize: 13, color: "var(--hv-ink-3)" }}>
          {searches > 0 ? `Search opened ${searches}×` : "Hover the links, press ⌘K, then scroll"}
        </p>
        <h2 style={{ margin: "10px 0 0", fontFamily: "var(--hv-font-serif)", fontSize: 34, fontWeight: 400, color: "var(--hv-ink)", letterSpacing: "-0.01em" }}>
          The calm way to run a team
        </h2>
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} style={{ marginTop: 28 }}>
            <div style={{ height: 10, width: `${62 - (i % 3) * 12}%`, borderRadius: 6, background: "var(--hv-line-strong)" }} />
            <div style={{ marginTop: 10, height: 8, width: "100%", borderRadius: 6, background: "var(--hv-line)" }} />
            <div style={{ marginTop: 8, height: 8, width: "88%", borderRadius: 6, background: "var(--hv-line)" }} />
            <div style={{ marginTop: 8, height: 8, width: `${70 + (i % 2) * 14}%`, borderRadius: 6, background: "var(--hv-line)" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
