"use client";

import { Toaster, toast } from "./toast-stack";

const wait = (ms: number, fail = false) =>
  new Promise<void>((resolve, reject) => setTimeout(() => (fail ? reject(new Error("timeout")) : resolve()), ms));

let deploys = 0;

const buttons = [
  {
    label: "Save",
    run: () => toast.success("Changes saved", { description: "Your workspace settings are up to date." }),
  },
  {
    label: "Deploy",
    run: () => {
      deploys += 1;
      const fail = deploys % 3 === 0;
      toast.promise(wait(1800, fail), {
        loading: "Deploying to production…",
        success: "Deployed in 1.8s",
        error: "Deploy failed, build timed out",
      });
    },
  },
  {
    label: "Archive",
    run: () =>
      toast("Thread archived", {
        action: { label: "Undo", onClick: () => toast.info("Thread restored") },
      }),
  },
  {
    label: "Fail",
    run: () => toast.error("Payment declined", { description: "The card on file has expired. Update it to keep your plan." }),
  },
];

export default function Demo() {
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 560,
        height: 400,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: 28,
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {buttons.map((b) => (
          <button
            key={b.label}
            type="button"
            onClick={b.run}
            className="press"
            style={{
              height: 34,
              padding: "0 14px",
              border: "1px solid var(--hv-line)",
              borderRadius: 11,
              background: "var(--hv-raised)",
              boxShadow: "0 1px 2px rgb(0 0 0 / 0.05)",
              font: "500 13px/1 var(--hv-font-sans)",
              color: "var(--hv-ink)",
              cursor: "pointer",
            }}
          >
            {b.label}
          </button>
        ))}
      </div>
      <Toaster contained />
    </div>
  );
}
