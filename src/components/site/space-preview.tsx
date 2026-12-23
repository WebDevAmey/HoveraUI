"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Segmented } from "./segmented";

type Device = "desktop" | "phone";

const sizes: Record<Device, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
};

const button =
  "press inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[12.5px] font-medium text-ink-2 transition-[color,background-color,transform] duration-150 hover:bg-raised hover:text-ink";

/**
 * A whole space, running inside the page. It lays out at a real screen size and is scaled to fit,
 * and the frame keeps its styles and shortcuts apart from the site's.
 */
export function SpacePreview({ slug, name }: { slug: string; name: string }) {
  const [device, setDevice] = useState<Device>("desktop");
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const src = `/live/${slug}`;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const size = sizes[device];
  const scale = device === "desktop" ? width / size.width : Math.min(1, (width - 32) / size.width, 680 / size.height);
  const inset = device === "desktop" ? 0 : 24;

  return (
    <div className="rounded-[22px] bg-surface p-1.5 ring-1 ring-line">
      <div className="flex items-center justify-between gap-3 py-1 pl-1 pr-1">
        <Segmented
          size="sm"
          label="Preview size"
          value={device}
          onChange={setDevice}
          options={[
            { value: "desktop", label: "Desktop" },
            { value: "phone", label: "Phone" },
          ]}
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            className={button}
            onClick={() => {
              setReady(false);
              setRun((n) => n + 1);
            }}
          >
            Reload
          </button>
          <a href={src} target="_blank" className={button}>
            Full screen
            <svg className="max-sm:hidden" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7.5 2H10v2.5M10 2 7 5M4.5 10H2V7.5M2 10l3-3" />
            </svg>
          </a>
        </div>
      </div>
      <div
        ref={stageRef}
        className="relative overflow-hidden rounded-[17px] bg-raised ring-1 ring-line"
        style={width ? { height: size.height * scale + inset * 2 } : { aspectRatio: "16 / 10" }}
      >
        {!ready && <p className="absolute inset-0 grid place-items-center text-[13px] text-ink-3">Loading {name}</p>}
        {width > 0 && (
          <iframe
            key={run}
            src={src}
            title={`${name}, live`}
            loading="lazy"
            onLoad={() => setReady(true)}
            className={cn(
              "absolute left-1/2 origin-top border-0 transition-opacity duration-300 ease-[var(--hv-ease-out)]",
              device === "phone" && "rounded-[36px] ring-1 ring-line-strong",
              !ready && "opacity-0",
            )}
            style={{ top: inset, width: size.width, height: size.height, marginLeft: -size.width / 2, transform: `scale(${scale})` }}
          />
        )}
      </div>
    </div>
  );
}
