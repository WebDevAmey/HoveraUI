"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./file-upload.module.css";

export type UploadStatus = "uploading" | "done" | "error";

export type FileUploadProps = Omit<HTMLAttributes<HTMLDivElement>, "onError"> & {
  /** Visible label above the tray. */
  label?: ReactNode;
  /** Small print under the tray, such as allowed types and size. */
  hint?: ReactNode;
  /** Same format as the input's accept attribute: "image/*,.pdf". */
  accept?: string;
  /** Largest allowed file, in bytes. */
  maxSize?: number;
  /** Most files the list will hold. */
  maxFiles?: number;
  multiple?: boolean;
  disabled?: boolean;
  /**
   * Sends one file. Call report with 0 to 1 as it goes; resolve when done, reject on failure.
   * Without it, files are accepted straight away.
   */
  upload?: (file: File, report: (progress: number) => void, signal: AbortSignal) => Promise<void>;
  onUploaded?: (file: File) => void;
  onRemove?: (file: File) => void;
  /** Files already uploaded, shown as done. */
  defaultFiles?: File[];
};

type Item = {
  id: string;
  file: File;
  status: UploadStatus;
  progress: number;
  error?: string;
  preview?: string;
  leaving?: boolean;
};

type Kind = "image" | "video" | "audio" | "sheet" | "archive" | "doc" | "file";

const HUES = {
  blue: ["#60a5fa", "#3b82f6", "#2563eb"],
  pink: ["#f472b6", "#ec4899", "#db2777"],
  violet: ["#a78bfa", "#8b5cf6", "#7c3aed"],
  orange: ["#fb923c", "#f97316", "#ea580c"],
  amber: ["#fbbf24", "#f59e0b", "#d97706"],
  green: ["#4ade80", "#22c55e", "#16a34a"],
  red: ["#f87171", "#ef4444", "#dc2626"],
  ink: ["#71717a", "#52525b", "#27272a"],
} as const;
type Hue = keyof typeof HUES;

const KIND_HUE: Record<Kind, Hue> = {
  image: "pink",
  video: "violet",
  audio: "orange",
  sheet: "green",
  archive: "amber",
  doc: "blue",
  file: "ink",
};

function kindOf(file: File): Kind {
  const type = file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  if (["csv", "xls", "xlsx", "numbers", "tsv"].includes(ext)) return "sheet";
  if (["zip", "rar", "7z", "tar", "gz", "tgz"].includes(ext)) return "archive";
  if (["pdf", "doc", "docx", "txt", "md", "rtf", "pages", "key", "ppt", "pptx"].includes(ext)) return "doc";
  return "file";
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

function accepts(file: File, accept?: string) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) =>
      rule.startsWith(".") ? name.endsWith(rule) : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : type === rule,
    );
}

/** A glossy tile: a two-stop colour body, a glass rim, a light across the top and a white glyph. */
function Glaze({ hue, size = 36, className, children }: { hue: Hue; size?: number; className?: string; children: ReactNode }) {
  const [hi, mid, lo] = HUES[hue];
  return (
    <span
      className={cn(styles.glaze, className)}
      aria-hidden="true"
      style={{ "--g-hi": hi, "--g-mid": mid, "--g-lo": lo, "--g-size": `${size}px` } as CSSProperties}
    >
      <svg viewBox="0 0 24 24" className={styles.glyph}>
        {children}
      </svg>
    </span>
  );
}

const glyphs: Record<Kind | "upload" | "check" | "alert", ReactNode> = {
  upload: (
    <>
      <path d="M12 15.5V5.5" />
      <path d="m7.5 9.5 4.5-4.5 4.5 4.5" />
      <path d="M5.5 18.5h13" />
    </>
  ),
  image: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m20 15.5-4.2-4.2L8 19" />
    </>
  ),
  video: <path d="M9 7.2v9.6l7.6-4.8z" fill="currentColor" />,
  audio: (
    <>
      <path d="M9.5 17V6.5l9-2V15" />
      <circle cx="7.5" cy="17" r="2" />
      <circle cx="16.5" cy="15" r="2" />
    </>
  ),
  sheet: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2.5" />
      <path d="M5 10h14M5 15h14M11 4v16" />
    </>
  ),
  archive: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2.5" />
      <path d="M12 4v1.5M12 8v1.5M12 12v1" />
      <rect x="10.5" y="14" width="3" height="3" rx="0.8" />
    </>
  ),
  doc: (
    <>
      <path d="M7 3.5h6.5L18 8v12.5H7z" />
      <path d="M13 3.5V8h5M10 12.5h5M10 16h5" />
    </>
  ),
  file: (
    <>
      <path d="M7 3.5h6.5L18 8v12.5H7z" />
      <path d="M13 3.5V8h5" />
    </>
  ),
  check: <path d="m7 12.5 3.2 3.2L17 9" />,
  alert: <path d="M12 7.5v5.5M12 16.6v.01" />,
};

let counter = 0;
const nextId = () => `f${++counter}-${Date.now().toString(36)}`;

/**
 * A file drop tray with a stack of glossy tiles that fans out as a file is dragged over it.
 * Each file gets a row with a tile coloured by type (or a real thumbnail for images), a
 * progress rail with a moving sheen, and a check that pops onto the tile when it lands.
 */
export function FileUpload({
  label = "Upload files",
  hint,
  accept,
  maxSize,
  maxFiles,
  multiple = true,
  disabled = false,
  upload,
  onUploaded,
  onRemove,
  defaultFiles,
  className,
  ...props
}: FileUploadProps) {
  const [items, setItems] = useState<Item[]>(() =>
    (defaultFiles ?? []).map((file, i) => ({ id: `d${i}`, file, status: "done", progress: 1 })),
  );
  const [over, setOver] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const controllers = useRef(new Map<string, AbortController>());
  const previews = useRef(new Set<string>());
  const id = useId();

  // Free object URLs and stop uploads when the component goes away.
  useEffect(() => {
    const urls = previews.current;
    const running = controllers.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      running.forEach((controller) => controller.abort());
    };
  }, []);

  const patch = (itemId: string, next: Partial<Item>) =>
    setItems((list) => list.map((item) => (item.id === itemId ? { ...item, ...next } : item)));

  const start = (item: Item) => {
    if (!upload) return;
    const controller = new AbortController();
    controllers.current.set(item.id, controller);
    upload(
      item.file,
      (progress) => {
        if (!controller.signal.aborted) patch(item.id, { progress: Math.max(0, Math.min(1, progress)) });
      },
      controller.signal,
    )
      .then(() => {
        if (controller.signal.aborted) return;
        patch(item.id, { status: "done", progress: 1 });
        setMessage(`${item.file.name} uploaded`);
        onUploaded?.(item.file);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        patch(item.id, { status: "error", error: "Upload failed" });
        setMessage(`${item.file.name} failed to upload`);
      })
      .finally(() => controllers.current.delete(item.id));
  };

  const add = (list: FileList | File[]) => {
    if (disabled) return;
    let files = Array.from(list);
    if (!multiple) files = files.slice(0, 1);
    const live = items.filter((item) => !item.leaving).length;
    if (maxFiles != null) files = files.slice(0, Math.max(0, maxFiles - live));
    if (files.length === 0) {
      setMessage(maxFiles != null ? `You can add up to ${maxFiles} files` : "");
      return;
    }

    const added: Item[] = files.map((file) => {
      const base = { id: nextId(), file, progress: 0 };
      if (!accepts(file, accept)) return { ...base, status: "error", error: "File type not allowed" };
      if (maxSize != null && file.size > maxSize) return { ...base, status: "error", error: `Over ${formatBytes(maxSize)}` };
      let preview: string | undefined;
      if (file.type.startsWith("image/") && file.size < 20 * 1024 * 1024) {
        preview = URL.createObjectURL(file);
        previews.current.add(preview);
      }
      return { ...base, status: upload ? "uploading" : "done", progress: upload ? 0 : 1, preview };
    });

    setItems((current) => (multiple ? [...added, ...current] : [...added, ...current.map((i) => ({ ...i, leaving: true }))]));
    setMessage(`${added.length} ${added.length === 1 ? "file" : "files"} added`);
    added.filter((item) => item.status === "uploading").forEach(start);
  };

  const remove = (item: Item) => {
    controllers.current.get(item.id)?.abort();
    controllers.current.delete(item.id);
    patch(item.id, { leaving: true });
    // The row's exit animation removes it; this is a backstop for hidden tabs where animations pause.
    window.setTimeout(() => drop(item.id), 450);
    setMessage(`${item.file.name} removed`);
    onRemove?.(item.file);
  };

  const drop = (itemId: string) => {
    const gone = items.find((item) => item.id === itemId);
    if (gone?.preview && previews.current.delete(gone.preview)) URL.revokeObjectURL(gone.preview);
    setItems((list) => list.filter((item) => item.id !== itemId));
  };

  const retry = (item: Item) => {
    const fresh = { ...item, status: "uploading" as const, progress: 0, error: undefined };
    patch(item.id, fresh);
    start(fresh);
  };

  const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes("Files");

  const dropProps = {
    onDragEnter: (event: DragEvent<HTMLDivElement>) => {
      if (disabled || !hasFiles(event)) return;
      event.preventDefault();
      depth.current++;
      setOver(true);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>) => {
      if (disabled || !hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setOver(false);
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      if (disabled) return;
      event.preventDefault();
      depth.current = 0;
      setOver(false);
      add(event.dataTransfer.files);
    },
  };

  return (
    <div className={cn(styles.root, className)} data-disabled={disabled || undefined} {...props}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
      )}

      <div className={styles.tray} data-over={over || undefined} {...dropProps}>
        <input
          ref={inputRef}
          id={id}
          type="file"
          className={styles.input}
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => {
            if (event.target.files) add(event.target.files);
            event.target.value = "";
          }}
        />
        <div className={styles.stack} aria-hidden="true">
          <Glaze hue="pink" size={40} className={styles.back}>
            {glyphs.image}
          </Glaze>
          <Glaze hue="amber" size={40} className={styles.back}>
            {glyphs.doc}
          </Glaze>
          <Glaze hue="blue" size={52} className={styles.front}>
            {glyphs.upload}
          </Glaze>
        </div>
        <p className={styles.title}>
          <span key={over ? "over" : "idle"}>{over ? "Release to upload" : "Drop files here"}</span>
        </p>
        <p className={styles.sub}>
          or <span className={styles.browse}>browse</span> from your computer
        </p>
      </div>

      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}

      {items.length > 0 && (
        <ul className={styles.list} aria-label="Files">
          {items.map((item) => {
            const kind = kindOf(item.file);
            const hue: Hue = item.status === "error" ? "red" : KIND_HUE[kind];
            const percent = Math.round(item.progress * 100);
            return (
              <li
                key={item.id}
                className={styles.row}
                data-status={item.status}
                data-leaving={item.leaving || undefined}
                onAnimationEnd={(event) => {
                  if (item.leaving && event.target === event.currentTarget) drop(item.id);
                }}
              >
                <div className={styles.rowInner}>
                  <div className={styles.thumb}>
                    {item.preview && item.status !== "error" ? (
                      <span className={cn(styles.glaze, styles.photo)} aria-hidden="true">
                        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
                        <img src={item.preview} alt="" />
                      </span>
                    ) : (
                      <Glaze hue={hue}>{item.status === "error" ? glyphs.alert : glyphs[kind]}</Glaze>
                    )}
                    {item.status === "done" && (
                      <Glaze hue="green" size={18} className={styles.badge}>
                        {glyphs.check}
                      </Glaze>
                    )}
                  </div>

                  <div className={styles.meta}>
                    <span className={styles.name} title={item.file.name}>
                      {item.file.name}
                    </span>
                    <span className={styles.detail}>
                      <span>{formatBytes(item.file.size)}</span>
                      <span className={styles.dot} aria-hidden="true" />
                      <span key={item.status} className={styles.state}>
                        {item.status === "uploading" ? `${percent}%` : item.status === "done" ? "Uploaded" : item.error}
                      </span>
                    </span>
                    <span
                      className={styles.rail}
                      role="progressbar"
                      aria-label={`${item.file.name} upload`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-hidden={item.status !== "uploading" || undefined}
                    >
                      <span className={styles.fill} style={{ transform: `scaleX(${item.progress})` }} />
                    </span>
                  </div>

                  {item.status === "error" && upload && item.error === "Upload failed" && (
                    <button type="button" className={styles.action} aria-label={`Retry ${item.file.name}`} onClick={() => retry(item)}>
                      <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3" />
                      </svg>
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.action}
                    aria-label={item.status === "uploading" ? `Cancel ${item.file.name}` : `Remove ${item.file.name}`}
                    onClick={() => remove(item)}
                    disabled={item.leaving}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <span role="status" className={styles.sr}>
        {message}
      </span>
    </div>
  );
}
