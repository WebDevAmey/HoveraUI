"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AvatarStack, type Person } from "./avatar-stack";

const face = (g: "women" | "men", n: number) => `https://randomuser.me/api/portraits/${g}/${n}.jpg`;

const team: Person[] = [
  { id: "ma", name: "Maya Chen", role: "Design lead", src: face("women", 44), online: true },
  { id: "jo", name: "Jonas Weber", role: "Engineering", src: face("men", 32) },
  { id: "pr", name: "Priya Raman", role: "Product", src: face("women", 68), online: true },
  { id: "le", name: "Leo Martins", role: "Research", src: face("men", 75) },
  { id: "ak", name: "Aiko Tanaka", role: "Brand", src: face("women", 26) },
  { id: "sa", name: "Sam Okafor", role: "Growth", src: face("men", 46), online: true },
  { id: "el", name: "Elena Rossi", role: "Support", src: face("women", 90) },
];

const guests = ["Noah Berg", "Iris Vale", "Omar Haddad"];

export default function AvatarStackDemo() {
  const [people, setPeople] = useState(team);
  const online = people.filter((p) => p.online).length;

  return (
    <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
      <AvatarStack
        people={people}
        max={4}
        onInvite={() => {
          const n = people.length - team.length;
          const name = guests[n % guests.length];
          setPeople((p) => [{ id: `${name}-${p.length}`, name, role: "Just invited", online: true }, ...p]);
        }}
      />
      <span style={{ display: "flex", gap: 6, alignItems: "center", color: "var(--hv-ink-3)", fontSize: 13, paddingLeft: 10 }}>
        <span style={{ display: "inline-grid", overflow: "hidden", color: "var(--hv-ink-2)", fontVariantNumeric: "tabular-nums" }}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={people.length}
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -12, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              style={{ gridArea: "1 / 1" }}
            >
              {people.length}
            </motion.span>
          </AnimatePresence>
        </span>
        people on this file · {online} here now
      </span>
    </div>
  );
}
