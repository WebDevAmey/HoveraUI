"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { LiquidStepper, type LiquidStep } from "./liquid-stepper";

const steps: LiquidStep[] = [
  { title: "Account", caption: "Name and email" },
  { title: "Workspace", caption: "Pick a URL" },
  { title: "Invite", caption: "Bring your team" },
  { title: "Launch", caption: "Say hello" },
];

const copy = [
  ["Create your account", "Start with your name and a work email. You can change both later."],
  ["Set up a workspace", "Choose where your team will live. The URL can be renamed any time."],
  ["Invite your team", "Add a few teammates now, or skip and invite them when you are ready."],
  ["Ready to launch", "Everything is in place. Launch to open your new workspace."],
  ["You are all set", "Your workspace is live. Start over to watch the flow drain back."],
];

const button = (primary: boolean): CSSProperties => ({
  height: 34,
  padding: "0 14px",
  border: primary ? 0 : "1px solid var(--hv-line)",
  borderRadius: 10,
  background: primary ? "var(--hv-ink)" : "var(--hv-raised)",
  color: primary ? "var(--hv-raised)" : "var(--hv-ink)",
  font: "500 13px/1 var(--hv-font-sans)",
  cursor: "pointer",
});

export default function Demo() {
  const [current, setCurrent] = useState(0);
  const prev = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const finished = current >= steps.length;

  // The copy below slides in from the side the stepper is moving toward.
  useLayoutEffect(() => {
    const dir = current >= prev.current ? 1 : -1;
    const changed = current !== prev.current;
    prev.current = current;
    if (!changed || !panel.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      panel.current.children,
      { x: dir * 18, opacity: 0, filter: "blur(4px)" },
      { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.55, ease: "power3.out", stagger: 0.06, delay: 0.12, overwrite: "auto" },
    );
  }, [current]);

  const [heading, body] = copy[Math.min(current, copy.length - 1)];

  return (
    <div
      style={{
        width: "min(520px, 100%)",
        padding: "26px 28px 22px",
        borderRadius: 20,
        border: "1px solid var(--hv-line)",
        background: "var(--hv-raised)",
        boxShadow: "0 1px 2px rgb(0 0 0 / 0.04), 0 12px 32px -18px rgb(0 0 0 / 0.18)",
      }}
    >
      <LiquidStepper steps={steps} current={current} onCurrentChange={setCurrent} />

      <div ref={panel} style={{ marginTop: 18, minHeight: 66 }}>
        <h3 style={{ margin: 0, font: "600 16px/1.3 var(--hv-font-sans)", color: "var(--hv-ink)" }}>{heading}</h3>
        <p style={{ margin: "6px 0 0", font: "400 13.5px/1.5 var(--hv-font-sans)", color: "var(--hv-ink-2)" }}>{body}</p>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
        <button
          type="button"
          style={{ ...button(false), visibility: current > 0 && !finished ? "visible" : "hidden" }}
          onClick={() => setCurrent((c) => Math.max(0, c - 1))}
        >
          Back
        </button>
        <button
          type="button"
          style={button(true)}
          onClick={() => setCurrent((c) => (c >= steps.length ? 0 : c + 1))}
        >
          {finished ? "Start over" : current === steps.length - 1 ? "Launch" : "Continue"}
        </button>
      </div>
    </div>
  );
}
