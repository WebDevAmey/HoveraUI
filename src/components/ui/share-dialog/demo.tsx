"use client";

import { useRef, useState } from "react";
import { ShareDialog, type ShareAccess, type ShareDialogHandle, type SharePerson } from "./share-dialog";

const team = (name: string, hue: number): SharePerson => ({ name, hue, email: `${name.split(" ")[0].toLowerCase()}@fern.example` });
const maya = team("Maya Lin", 0);
const sana = team("Sana Qureshi", 4);
const directory = [
  maya,
  sana,
  team("Leo Brandt", 1),
  team("Ines Duarte", 3),
  team("Theo Park", 2),
  team("Lena Okafor", 5),
  team("Jonas Weber", 6),
];
const access: ShareAccess[] = [
  { person: maya, role: "edit", state: "owner" },
  { person: sana, role: "edit", state: "member" },
];
const sample = "leo@fern.example, Ana Souza <ana@harbor.example>; Theo Park";

export default function ShareDialogDemo() {
  const [opened, setOpened] = useState<string[]>([]);
  const dialog = useRef<ShareDialogHandle>(null);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", justifyItems: "center", gap: 12, width: "100%" }}>
      <ShareDialog
        ref={dialog}
        title="Spring launch plan"
        url="https://fern.example/d/spring-launch-plan"
        org={{ name: "Fern", domain: "fern.example" }}
        directory={directory}
        access={access}
        opened={opened}
        onInvite={async (people) => {
          await new Promise((done) => setTimeout(done, 650));
          // Stands in for people opening their invites.
          people.slice(0, 2).forEach((p, i) => setTimeout(() => setOpened((all) => [...all, p.email]), 3200 + i * 1700));
        }}
      />
      <button
        type="button"
        onClick={() => dialog.current?.paste(sample)}
        style={{
          height: 44,
          padding: "0 16px",
          border: 0,
          borderRadius: 12,
          background: "none",
          color: "var(--hv-ink-2)",
          font: "500 13px/1 var(--hv-font-sans)",
          cursor: "pointer",
        }}
      >
        Paste a sample list
      </button>
    </div>
  );
}
