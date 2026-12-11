"use client";

import { useState } from "react";
import { EditReview, type DiffHunk } from "./edit-review";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const hunks: DiffHunk[] = [
  {
    id: "a",
    start: 12,
    note: "Read the token from the cookie, not the header",
    lines: [
      { type: "ctx", text: "export async function getSession(req: Request) {" },
      { type: "del", text: '  const token = req.headers.get("x-token");' },
      { type: "add", text: '  const token = cookies(req).get("session");' },
      { type: "add", text: "  if (!token) return null;" },
      { type: "ctx", text: "  return verify(token);" },
    ],
  },
  {
    id: "b",
    start: 31,
    note: "Expire sessions after 7 days",
    lines: [
      { type: "ctx", text: "const session = await db.session.create({" },
      { type: "del", text: "  data: { userId }," },
      { type: "add", text: "  data: { userId, expiresAt: days(7) }," },
      { type: "ctx", text: "});" },
    ],
  },
  {
    id: "c",
    start: 48,
    note: "Drop the unused logger",
    lines: [
      { type: "del", text: 'import { log } from "./log";' },
      { type: "ctx", text: 'import { verify } from "./jwt";' },
    ],
  },
];

export default function EditReviewDemo() {
  const [key, setKey] = useState(0);
  return (
    <div style={{ width: "100%", maxWidth: 560, display: "grid", gap: 12 }}>
      <EditReview key={key} file="src/lib/auth.ts" hunks={hunks} onApply={() => wait(900)} />
      <button
        type="button"
        onClick={() => setKey((k) => k + 1)}
        style={{ justifySelf: "start", padding: 0, border: 0, background: "none", color: "var(--hv-ink-3)", font: "inherit", fontSize: 12.5, cursor: "pointer" }}
      >
        Reset demo
      </button>
    </div>
  );
}
