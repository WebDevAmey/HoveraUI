"use client";

import { useState } from "react";
import { Composer, type ComposerMessage } from "./composer";
import styles from "./demo.module.css";

type Entry = { id: number; text: string; files: number; tools: string[]; reply?: string };

const commands = [
  { id: "summarize", label: "Summarize", hint: "Condense the thread into key points", insert: "Summarize this thread in three bullets" },
  { id: "translate", label: "Translate", hint: "Rewrite the last message in another language", insert: "Translate the last message into Spanish" },
  { id: "draft", label: "Draft reply", hint: "Write a reply in your usual tone", insert: "Draft a short, friendly reply" },
  { id: "clear", label: "Clear", hint: "Start a fresh conversation" },
];

const models = [
  { id: "large", label: "Atlas Large", hint: "Most capable, for hard problems" },
  { id: "standard", label: "Atlas", hint: "Fast and smart for everyday work" },
  { id: "mini", label: "Atlas Mini", hint: "Quickest answers" },
];

// Uses the browser's real folder picker where it exists, and a sample name elsewhere.
async function pickFolder() {
  const picker = (window as unknown as { showDirectoryPicker?: () => Promise<{ name: string }> }).showDirectoryPicker;
  if (!picker) return "hovera-ui";
  try {
    return (await picker()).name;
  } catch {
    return null;
  }
}

const tools = [
  {
    id: "search",
    label: "Search",
    hue: "sky" as const,
    icon: (
      <svg viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="5.5" />
        <path d="M2.5 8h11M8 2.5c1.6 1.6 2.4 3.4 2.4 5.5S9.6 11.9 8 13.5M8 2.5C6.4 4.1 5.6 5.9 5.6 8s.8 3.9 2.4 5.5" />
      </svg>
    ),
  },
  {
    id: "think",
    label: "Think",
    hue: "amber" as const,
    icon: (
      <svg viewBox="0 0 16 16">
        <path d="M8 2.5a4 4 0 0 0-2.3 7.3c.4.3.6.7.6 1.2v.5h3.4V11c0-.5.2-.9.6-1.2A4 4 0 0 0 8 2.5ZM6.6 13.5h2.8" />
      </svg>
    ),
  },
];

export default function Demo() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [branch, setBranch] = useState("main");
  const [model, setModel] = useState("standard");

  const send = (message: ComposerMessage, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const id = Date.now();
      setEntries((list) => [...list, { id, text: message.text, files: message.files.length, tools: message.tools }]);
      const timer = window.setTimeout(() => {
        const reply = message.tools.includes("search") ? "Here’s what I found, with sources." : "Done. Anything else?";
        setEntries((list) => list.map((e) => (e.id === id ? { ...e, reply } : e)));
        resolve();
      }, 2200);
      signal.addEventListener("abort", () => {
        window.clearTimeout(timer);
        setEntries((list) => list.map((e) => (e.id === id ? { ...e, reply: "Stopped." } : e)));
        reject(new DOMException("Stopped", "AbortError"));
      });
    });

  return (
    <div className={styles.root}>
      <ol className={styles.thread} aria-label="Conversation">
        {entries.length === 0 && <li className={styles.empty}>Type a message, or start with / for commands</li>}
        {entries.slice(-3).map((entry) => (
          <li key={entry.id} className={styles.turn}>
            <p className={styles.mine}>
              {entry.text || "Sent attachments"}
              {(entry.files > 0 || entry.tools.length > 0) && (
                <span className={styles.meta}>
                  {[entry.files > 0 && `${entry.files} file${entry.files > 1 ? "s" : ""}`, ...entry.tools].filter(Boolean).join(" · ")}
                </span>
              )}
            </p>
            <p className={styles.reply} data-waiting={!entry.reply || undefined}>
              {entry.reply ?? "Writing…"}
            </p>
          </li>
        ))}
      </ol>
      <Composer
        placeholder="Ask anything, or type / for commands"
        accept=""
        tools={tools}
        defaultTools={["search"]}
        commands={commands}
        onCommand={(id) => id === "clear" && setEntries([])}
        onSend={send}
        maxLength={2000}
        branch={branch}
        branches={["main", "dev", "feat/composer-footer"]}
        onBranchChange={setBranch}
        onPickFolder={pickFolder}
        usage={{ used: 0.42, label: "your 5-hour limit" }}
        models={models}
        model={model}
        onModelChange={setModel}
      />
    </div>
  );
}
