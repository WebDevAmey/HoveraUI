"use client";

import type { ReactNode } from "react";
import { DropletMenu, type DropletAction } from "./droplet-menu";

const icon = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);

const share: DropletAction[] = [
  {
    id: "copy",
    label: "Copy link",
    feedback: "Link copied",
    icon: icon(
      <>
        <path d="M7.6 10.4a2.6 2.6 0 0 0 3.7 0l2.4-2.4a2.6 2.6 0 0 0-3.7-3.7l-.6.6" />
        <path d="M10.4 7.6a2.6 2.6 0 0 0-3.7 0L4.3 10a2.6 2.6 0 0 0 3.7 3.7l.6-.6" />
      </>,
    ),
  },
  {
    id: "email",
    label: "Email",
    icon: icon(
      <>
        <rect x="2.5" y="4" width="13" height="10" rx="2" />
        <path d="m3 5 6 4.6L15 5" />
      </>,
    ),
  },
  {
    id: "message",
    label: "Message",
    icon: icon(<path d="M4.6 14.6 3 15.5l.6-2.6A6 6 0 1 1 6 14.4a6 6 0 0 1-1.4.2Z" />),
  },
  {
    id: "save",
    label: "Save for later",
    feedback: "Saved",
    icon: icon(<path d="M5 2.8h8a.8.8 0 0 1 .8.8v11.6L9 12.2l-4.8 3V3.6a.8.8 0 0 1 .8-.8Z" />),
  },
];

const create: DropletAction[] = [
  { id: "note", label: "New note", icon: icon(<path d="M11.8 3.4a1.6 1.6 0 0 1 2.3 2.3l-7.6 7.6-3.1.8.8-3.1Z" />) },
  {
    id: "photo",
    label: "Add photo",
    icon: icon(
      <>
        <rect x="2.5" y="3.5" width="13" height="11" rx="2" />
        <circle cx="6.6" cy="7.4" r="1.3" />
        <path d="m15.5 11.5-3.4-3.3-6.6 6.3" />
      </>,
    ),
  },
  {
    id: "voice",
    label: "Record voice",
    icon: icon(
      <>
        <rect x="6.5" y="2.5" width="5" height="8.5" rx="2.5" />
        <path d="M4 8.8a5 5 0 0 0 10 0M9 13.8v1.9" />
      </>,
    ),
  },
];

const plus = (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M10 4v12M4 10h12" />
  </svg>
);

export default function DropletMenuDemo() {
  return (
    <div
      style={{
        width: "min(500px, 100%)",
        padding: "24px 24px 20px",
        borderRadius: 20,
        border: "1px solid var(--hv-line)",
        background: "var(--hv-raised)",
        boxShadow: "0 1px 2px rgb(0 0 0 / 0.04), 0 12px 32px -18px rgb(0 0 0 / 0.18)",
      }}
    >
      <p style={{ margin: 0, font: "500 12px/1 var(--hv-font-sans)", color: "var(--hv-ink-3)" }}>Field notes · 6 min read</p>
      <h3 style={{ margin: "10px 0 0", font: "600 19px/1.3 var(--hv-font-sans)", color: "var(--hv-ink)", textWrap: "balance" }}>
        Why the best interfaces feel a little bit wet
      </h3>
      <p style={{ margin: "8px 0 0", font: "400 13.5px/1.55 var(--hv-font-sans)", color: "var(--hv-ink-2)" }}>
        Surface tension is the reason a droplet holds its shape and the reason it lets go. Borrow it, and a menu stops
        appearing and starts arriving.
      </p>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22 }}>
        <DropletMenu
          actions={share}
          label="Share"
          onSelect={(id) => {
            if (id === "copy") navigator.clipboard?.writeText(window.location.href).catch(() => {});
          }}
        />
        <DropletMenu actions={create} direction="up" tone="accent" label="Create" icon={plus} />
      </div>
    </div>
  );
}
