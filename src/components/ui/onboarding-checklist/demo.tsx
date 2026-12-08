"use client";

import { useState } from "react";
import { OnboardingChecklist, type ChecklistStep } from "./onboarding-checklist";

const steps: ChecklistStep[] = [
  {
    id: "profile",
    title: "Create your workspace",
    description: "Pick a name and an icon so your team knows they are in the right place.",
    action: { label: "Set up workspace" },
  },
  {
    id: "invite",
    title: "Invite your team",
    description: "Work is better together. Invite by email or share a link that expires in a week.",
    action: { label: "Invite people" },
  },
  {
    id: "connect",
    title: "Connect GitHub",
    description: "Link pull requests to issues so they close themselves when the code ships.",
    action: { label: "Connect" },
  },
  {
    id: "first",
    title: "Create your first issue",
    description: "Press C anywhere to write one. Add a label and an owner and you are off.",
    action: { label: "New issue" },
  },
];

export default function Demo() {
  const [key, setKey] = useState(0);
  const [hidden, setHidden] = useState(false);
  return (
    <div style={{ display: "grid", justifyItems: "center", alignContent: "start", gap: 14, width: "min(100%, 400px)", minHeight: 400 }}>
      {hidden ? (
        <button
          type="button"
          onClick={() => {
            setHidden(false);
            setKey((k) => k + 1);
          }}
          style={{ marginTop: 24, border: 0, background: "none", padding: "4px 8px", font: "500 12.5px/1 var(--hv-font-sans)", color: "var(--hv-ink-3)", cursor: "pointer" }}
        >
          Start over
        </button>
      ) : (
        <OnboardingChecklist
          key={key}
          title="Get started with Northwind"
          steps={steps}
          defaultCompleted={["profile"]}
          onDismiss={() => setHidden(true)}
          style={{ width: "100%" }}
        />
      )}
    </div>
  );
}
