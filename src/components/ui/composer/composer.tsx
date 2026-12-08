"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type DragEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./composer.module.css";

const HUES = {
  sky: ["#7dd3fc", "#0ea5e9", "#0369a1"],
  amber: ["#fcd34d", "#f59e0b", "#b45309"],
  green: ["#86efac", "#22c55e", "#15803d"],
  pink: ["#f9a8d4", "#ec4899", "#be185d"],
  blue: ["#93c5fd", "#3b82f6", "#1d4ed8"],
  teal: ["#5eead4", "#14b8a6", "#0f766e"],
  ink: ["#a1a1aa", "#71717a", "#3f3f46"],
} as const;

export type ComposerHue = keyof typeof HUES;

export type ComposerTool = { id: string; label: string; hue?: ComposerHue; icon?: ReactNode };
export type ComposerCommand = {
  id: string;
  label: string;
  /** One line under the label. */
  hint?: string;
  /** Text to put in the box when chosen. Without it, onCommand runs and the box clears. */
  insert?: string;
};
export type ComposerMessage = { text: string; files: File[]; tools: string[] };
export type ComposerModel = { id: string; label: string; hint?: string };
export type ComposerUsage = {
  /** How much is used, from 0 to 1. */
  used: number;
  /** What it is measured against, such as "5-hour limit". */
  label: string;
};

export type ComposerProps = Omit<HTMLAttributes<HTMLDivElement>, "onSubmit"> & {
  placeholder?: string;
  /** Called on send. Return a promise to show Stop until it settles; the signal aborts on Stop. */
  onSend?: (message: ComposerMessage, signal: AbortSignal) => Promise<void> | void;
  onStop?: () => void;
  /** Toggle pills in the toolbar. */
  tools?: ComposerTool[];
  defaultTools?: string[];
  /** Typing "/" at the start opens these. */
  commands?: ComposerCommand[];
  onCommand?: (id: string) => void;
  /** Turns attachments on. Same format as the input's accept attribute; "" accepts anything. */
  accept?: string;
  maxLength?: number;
  disabled?: boolean;
  /** Accessible name for the text box. */
  label?: string;
  /** Current git branch, shown under the box on the left. */
  branch?: string;
  branches?: string[];
  onBranchChange?: (branch: string) => void;
  /** Chosen project folder. Without one, the button reads "Select project folder". */
  folder?: string | null;
  /** Opens a folder picker. Return the folder's name to show it. */
  onPickFolder?: () => Promise<string | null | undefined> | string | null | undefined | void;
  /** A small meter on the right, such as plan usage. */
  usage?: ComposerUsage;
  models?: ComposerModel[];
  model?: string;
  onModelChange?: (id: string) => void;
};

type Attachment = { id: string; file: File; preview?: string };

const MAX_HEIGHT = 220;
let seq = 0;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const ext = (name: string) => (name.includes(".") ? name.split(".").pop()!.slice(0, 4).toUpperCase() : "FILE");

/** Fallback glyph for a tool with no icon: a small ring that fills when the tool is on. */
function ToolDot() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.toolDot}>
      <circle cx="8" cy="8" r="3.25" />
    </svg>
  );
}

const Glyph = {
  branch: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="4.5" cy="3.75" r="1.5" />
      <circle cx="4.5" cy="12.25" r="1.5" />
      <circle cx="11.5" cy="5.25" r="1.5" />
      <path d="M4.5 5.25v5.5M11.5 6.75c0 2.5-2.5 2.75-5 3.75" />
    </svg>
  ),
  folder: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2.25 4.75c0-.83.67-1.5 1.5-1.5h2.6l1.4 1.5h4.5c.83 0 1.5.67 1.5 1.5v5.5c0 .83-.67 1.5-1.5 1.5h-8.5c-.83 0-1.5-.67-1.5-1.5z" />
    </svg>
  ),
  chevron: (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="chev">
      <path d="m5 6.5 3 3 3-3" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="m3.75 8.5 2.75 2.75 5.75-6.5" />
    </svg>
  ),
};

type MenuItem = { id: string; label: string; hint?: string };

/** A quiet footer button that opens a short list below it. */
function Menu({
  label,
  icon,
  text,
  items,
  value,
  onChange,
  align = "start",
}: {
  label: string;
  icon?: ReactNode;
  text: ReactNode;
  items: MenuItem[];
  value?: string;
  onChange?: (id: string) => void;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus({ preventScroll: true });
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const show = () => {
    setActive(Math.max(0, items.findIndex((item) => item.id === value)));
    setOpen(true);
  };
  const pick = (item: MenuItem) => {
    onChange?.(item.id);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };
  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return (
    <div ref={rootRef} className={styles.menuRoot}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.foot}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${typeof text === "string" ? text : ""}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            show();
          }
        }}
      >
        {icon}
        <span className={styles.footText}>{text}</span>
        {Glyph.chevron}
      </button>
      {open && (
        <div
          ref={listRef}
          className={styles.pop}
          data-align={align}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-${active}`}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActive((a) => (a + step + items.length) % items.length);
            } else if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              pick(items[active]);
            } else if (event.key === "Escape" || event.key === "Tab") {
              event.preventDefault();
              close();
            }
          }}
        >
          {items.map((item, i) => (
            <div
              key={item.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={item.id === value}
              data-active={i === active || undefined}
              className={styles.popItem}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(item)}
            >
              <span className={styles.popText}>
                <span className={styles.popLabel}>{item.label}</span>
                {item.hint && <span className={styles.popHint}>{item.hint}</span>}
              </span>
              <span className={styles.popCheck}>{item.id === value && Glyph.check}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** A thin ring that fills with use, turning amber near the limit and red at it. */
function UsageMeter({ usage }: { usage: ComposerUsage }) {
  const used = Math.max(0, Math.min(1, usage.used));
  const pct = Math.round(used * 100);
  const level = used >= 0.95 ? "full" : used >= 0.8 ? "high" : "ok";
  return (
    <span className={styles.usage} data-level={level} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Usage: ${pct}% of ${usage.label}`} title={`${pct}% of ${usage.label}`}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6" className={styles.usageTrack} />
        <circle cx="8" cy="8" r="6" className={styles.usageFill} pathLength={100} strokeDasharray={`${pct} 100`} transform="rotate(-90 8 8)" />
      </svg>
      <span className={styles.usageText}>{pct}%</span>
    </span>
  );
}

/**
 * A message composer: a box that grows as you write, attachments by button, paste or drop,
 * tool pills, a "/" command menu, and a send button that fills in once there is something to
 * send and turns into Stop while the reply is on its way.
 */
export function Composer({
  placeholder = "Write a message…",
  onSend,
  onStop,
  tools = [],
  defaultTools = [],
  commands = [],
  onCommand,
  accept,
  maxLength,
  disabled = false,
  label = "Message",
  branch,
  branches,
  onBranchChange,
  folder,
  onPickFolder,
  usage,
  models,
  model,
  onModelChange,
  className,
  ...props
}: ComposerProps) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [active, setActive] = useState<string[]>(defaultTools);
  const [pending, setPending] = useState(false);
  const [over, setOver] = useState(false);
  const [menuIndex, setMenuIndex] = useState(0);
  const [menuDismissed, setMenuDismissed] = useState(false);
  const [pickedFolder, setPickedFolder] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const depth = useRef(0);
  const previews = useRef(new Set<string>());
  const id = useId();

  const attachable = accept !== undefined;
  const query = /^\/(\S*)$/.exec(text)?.[1];
  const matches = query == null ? [] : commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));
  const menuOpen = !menuDismissed && query != null && matches.length > 0;
  const highlighted = Math.min(menuIndex, Math.max(0, matches.length - 1));
  const canSend = !disabled && !pending && (text.trim().length > 0 || files.length > 0) && !menuOpen;
  const nearLimit = maxLength != null && text.length >= maxLength * 0.8;

  // Grow with the text, up to a cap; past it the box scrolls. Typing never animates.
  useIsoLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    area.style.height = "auto";
    area.style.height = `${Math.min(area.scrollHeight, MAX_HEIGHT)}px`;
    area.style.overflowY = area.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [text]);

  useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      controller.current?.abort();
    };
  }, []);

  const addFiles = (list: FileList | File[]) => {
    if (!attachable || disabled) return;
    const added = Array.from(list).map((file) => {
      let preview: string | undefined;
      if (file.type.startsWith("image/")) {
        preview = URL.createObjectURL(file);
        previews.current.add(preview);
      }
      return { id: `a${++seq}`, file, preview };
    });
    if (added.length) setFiles((current) => [...current, ...added]);
  };

  const removeFile = (attachment: Attachment) => {
    if (attachment.preview && previews.current.delete(attachment.preview)) URL.revokeObjectURL(attachment.preview);
    setFiles((current) => current.filter((f) => f.id !== attachment.id));
    areaRef.current?.focus();
  };

  const send = async () => {
    if (!canSend) return;
    const message = { text: text.trim(), files: files.map((f) => f.file), tools: active };
    setText("");
    setFiles([]);
    const next = new AbortController();
    controller.current = next;
    const result = onSend?.(message, next.signal);
    areaRef.current?.focus();
    if (result instanceof Promise) {
      setPending(true);
      try {
        await result;
      } catch {
        // The caller reports its own errors; Stop also lands here.
      } finally {
        if (controller.current === next) setPending(false);
      }
    }
  };

  const stop = () => {
    controller.current?.abort();
    controller.current = null;
    setPending(false);
    onStop?.();
    areaRef.current?.focus();
  };

  const choose = (command: ComposerCommand) => {
    if (command.insert != null) setText(command.insert);
    else {
      setText("");
      onCommand?.(command.id);
    }
    setMenuIndex(0);
    areaRef.current?.focus();
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (menuOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setMenuIndex((highlighted + step + matches.length) % matches.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        choose(matches[highlighted]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuDismissed(true);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    } else if (event.key === "Escape" && pending) {
      event.preventDefault();
      stop();
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    if (!attachable || event.clipboardData.files.length === 0) return;
    event.preventDefault();
    addFiles(event.clipboardData.files);
  };

  const hasFiles = (event: DragEvent) => attachable && Array.from(event.dataTransfer.types).includes("Files");

  return (
    <div
      className={cn(styles.root, className)}
      data-over={over || undefined}
      data-disabled={disabled || undefined}
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current++;
        setOver(true);
      }}
      onDragOver={(event) => {
        if (hasFiles(event)) event.preventDefault();
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setOver(false);
        addFiles(event.dataTransfer.files);
      }}
      {...props}
    >
      {menuOpen && (
        <div className={styles.menu} role="listbox" id={`${id}-commands`} aria-label="Commands">
          {matches.map((command, i) => (
            <div
              key={command.id}
              id={`${id}-cmd-${i}`}
              role="option"
              aria-selected={i === highlighted}
              className={styles.command}
              onPointerEnter={() => setMenuIndex(i)}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(command)}
            >
              <span className={styles.slash} aria-hidden="true">
                /
              </span>
              <span className={styles.commandText}>
                <span className={styles.commandLabel}>{command.label}</span>
                {command.hint && <span className={styles.commandHint}>{command.hint}</span>}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className={styles.box}>
        {files.length > 0 && (
          <ul className={styles.files} aria-label="Attachments">
            {files.map((attachment) => (
              <li key={attachment.id} className={styles.file}>
                {attachment.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
                  <img className={styles.thumb} src={attachment.preview} alt="" />
                ) : (
                  <span className={styles.ext} aria-hidden="true">
                    {ext(attachment.file.name)}
                  </span>
                )}
                <span className={styles.fileText}>
                  <span className={styles.fileName}>{attachment.file.name}</span>
                  <span className={styles.fileSize}>{formatBytes(attachment.file.size)}</span>
                </span>
                <button
                  type="button"
                  className={styles.fileRemove}
                  aria-label={`Remove ${attachment.file.name}`}
                  onClick={() => removeFile(attachment)}
                >
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="m3.5 3.5 5 5M8.5 3.5l-5 5" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}

        <textarea
          ref={areaRef}
          className={styles.area}
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-label={label}
          maxLength={maxLength}
          disabled={disabled}
          role={commands.length ? "combobox" : undefined}
          aria-expanded={commands.length ? menuOpen : undefined}
          aria-controls={menuOpen ? `${id}-commands` : undefined}
          aria-activedescendant={menuOpen ? `${id}-cmd-${highlighted}` : undefined}
          aria-autocomplete={commands.length ? "list" : undefined}
          onChange={(event) => {
            setText(event.target.value);
            setMenuIndex(0);
            setMenuDismissed(false);
          }}
          onKeyDown={onKey}
          onPaste={onPaste}
        />

        <div className={styles.bar}>
          {attachable && (
            <>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={accept || undefined}
                className={styles.hidden}
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  if (event.target.files) addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                className={styles.iconButton}
                aria-label="Attach files"
                onClick={() => fileRef.current?.click()}
                disabled={disabled}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 3.25v9.5M3.25 8h9.5" />
                </svg>
              </button>
            </>
          )}

          {tools.map((tool) => {
            const on = active.includes(tool.id);
            const [hi, mid, lo] = HUES[tool.hue ?? "blue"];
            return (
              <button
                key={tool.id}
                type="button"
                className={styles.tool}
                aria-pressed={on}
                disabled={disabled}
                style={{ "--t-hi": hi, "--t-mid": mid, "--t-lo": lo } as CSSProperties}
                onClick={() => setActive((list) => (on ? list.filter((t) => t !== tool.id) : [...list, tool.id]))}
              >
                <span className={styles.toolIcon} aria-hidden="true">
                  {tool.icon ?? <ToolDot />}
                </span>
                {tool.label}
                <span className={styles.toolClose} aria-hidden="true">
                  <svg viewBox="0 0 16 16">
                    <path d="M5 5l6 6M11 5l-6 6" />
                  </svg>
                </span>
              </button>
            );
          })}

          <span className={styles.spacer} />

          {nearLimit && (
            <span className={styles.count} data-full={text.length >= maxLength! || undefined}>
              {maxLength! - text.length}
            </span>
          )}

          <button
            type="button"
            className={styles.send}
            data-state={pending ? "stop" : canSend ? "ready" : "idle"}
            aria-label={pending ? "Stop" : "Send message"}
            disabled={!pending && !canSend}
            onClick={pending ? stop : send}
          >
            <svg className={styles.sendIcon} viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 12.5v-9M4 7.25 8 3.25l4 4" />
            </svg>
            <svg className={styles.stopIcon} viewBox="0 0 16 16" aria-hidden="true">
              <rect x="4.75" y="4.75" width="6.5" height="6.5" rx="1.5" />
            </svg>
            <svg className={styles.ring} viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="16.5" pathLength={100} />
            </svg>
          </button>
        </div>
      </div>


      {(branch || onPickFolder || folder || usage || models?.length) && (
        <div className={styles.footer}>
          <div className={styles.footSide}>
            {branch && (
              <Menu
                label="Branch"
                icon={Glyph.branch}
                text={branch}
                value={branch}
                items={(branches ?? [branch]).map((b) => ({ id: b, label: b }))}
                onChange={onBranchChange}
              />
            )}
            {(onPickFolder || folder !== undefined) && (
              <button
                type="button"
                className={styles.foot}
                data-empty={!(folder ?? pickedFolder) || undefined}
                aria-busy={picking}
                onClick={async () => {
                  if (!onPickFolder || picking) return;
                  setPicking(true);
                  try {
                    const name = await onPickFolder();
                    if (typeof name === "string") setPickedFolder(name);
                  } finally {
                    setPicking(false);
                  }
                }}
              >
                {Glyph.folder}
                <span className={styles.footText}>{folder ?? pickedFolder ?? "Select project folder"}</span>
              </button>
            )}
          </div>
          <div className={styles.footSide}>
            {usage && <UsageMeter usage={usage} />}
            {models && models.length > 0 && (
              <Menu
                label="Model"
                text={models.find((m) => m.id === model)?.label ?? models[0].label}
                value={model ?? models[0].id}
                items={models}
                onChange={onModelChange}
                align="end"
              />
            )}
          </div>
        </div>
      )}

      <span className={styles.sr} role="status">
        {pending ? "Sending" : ""}
      </span>
    </div>
  );
}
