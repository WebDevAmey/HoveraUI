"use client";

import { useState, type ReactNode } from "react";
import { ResponseVariants, type ResponseVariant } from "./response-variants";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const takes: { text: string; content: ReactNode }[] = [
  {
    text: "Lead with the outcome.",
    content: (
      <p>
        Lead with the outcome. Open on what changed for the customer, then explain how you got there in two or three
        short lines.
      </p>
    ),
  },
  {
    text: "Three ways to tighten it.",
    content: (
      <>
        <p>Three ways to tighten it:</p>
        <ul>
          <li>Cut the opening paragraph; it repeats the title.</li>
          <li>Move the numbers up so they land first.</li>
          <li>End on one clear next step, not three.</li>
        </ul>
      </>
    ),
  },
  {
    text: "Keep it to one screen.",
    content: <p>Keep it to one screen. If a reader has to scroll to find the point, the point is buried.</p>,
  },
];

export default function ResponseVariantsDemo() {
  const [variants, setVariants] = useState<ResponseVariant[]>([{ id: "t0", ...takes[0] }]);

  return (
    <ResponseVariants
      variants={variants}
      onRegenerate={async () => {
        await wait(1200);
        const take = takes[variants.length % takes.length];
        setVariants((v) => [...v, { id: `t${Date.now()}-${v.length}`, ...take }]);
      }}
    />
  );
}
