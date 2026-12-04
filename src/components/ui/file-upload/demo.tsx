"use client";

import { useState } from "react";
import { FileUpload } from "./file-upload";

// A pretend upload: progress arrives in uneven steps, like a real network.
function fakeUpload(file: File, report: (progress: number) => void, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    let progress = 0;
    const speed = Math.max(0.04, Math.min(0.22, 400_000 / Math.max(file.size, 1)));
    const tick = () => {
      if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
      progress = Math.min(1, progress + speed * (0.5 + Math.random()));
      report(progress);
      if (progress >= 1) resolve();
      else timer = window.setTimeout(tick, 180 + Math.random() * 220);
    };
    let timer = window.setTimeout(tick, 250);
    signal.addEventListener("abort", () => window.clearTimeout(timer));
  });
}

const MB = 1024 * 1024;

export default function Demo() {
  const [seed] = useState(() => [
    new File([new Uint8Array(Math.round(1.8 * MB))], "q3-report.pdf", { type: "application/pdf" }),
    new File([new Uint8Array(Math.round(3.2 * MB))], "brand-assets.zip", { type: "application/zip" }),
  ]);

  return (
    <div style={{ width: "min(100%, 420px)" }}>
      <FileUpload
        label="Attachments"
        hint="Any file up to 25 MB"
        maxSize={25 * MB}
        upload={fakeUpload}
        defaultFiles={seed}
      />
    </div>
  );
}
