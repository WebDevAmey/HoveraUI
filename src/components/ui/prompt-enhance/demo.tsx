"use client";

import { useState } from "react";
import { PromptEnhance } from "./prompt-enhance";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export default function PromptEnhanceDemo() {
  const [value, setValue] = useState("write a launch post for our new dark mode");

  return (
    <PromptEnhance
      value={value}
      onChange={setValue}
      enhance={async (text) => {
        await wait(1300);
        const topic = text.replace(/^write\s+/i, "").replace(/\.$/, "");
        return `Write a short, upbeat ${topic} for our blog. Open with the problem it solves for people who work late, show two before and after screenshots, keep it under 200 words, and end with one clear line on how to turn it on.`;
      }}
    />
  );
}
