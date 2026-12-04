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
  { id: "search", label: "Search", hue: "sky" as const },
  { id: "think", label: "Think", hue: "amber" as const },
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
