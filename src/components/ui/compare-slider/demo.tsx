"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CompareSlider } from "./compare-slider";

const ease = [0.23, 1, 0.32, 1] as const;
const photo = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?w=${w}&q=80&auto=format&fit=crop`;

// Unsplash photos. "Raw" is the flat camera file, "Graded" is the finished edit.
const scenes = [
  { id: "1506905925346-21bda4d32df4", name: "Alpine ridge", note: "Warm sunrise grade", grade: "saturate(1.3) contrast(1.08) sepia(0.12) brightness(1.02)" },
  { id: "1501785888041-af3ef285b470", name: "Glacier lake", note: "Cool, deep blues", grade: "saturate(1.35) contrast(1.1) hue-rotate(-8deg)" },
  { id: "1441974231531-c6227db76b6e", name: "Old forest", note: "Lifted greens, soft light", grade: "saturate(1.25) contrast(1.06) brightness(1.06)" },
  { id: "1507525428034-b723cf961d3e", name: "Quiet coast", note: "Clear water, bright sand", grade: "saturate(1.4) contrast(1.08) brightness(1.03)" },
];

const raw = "saturate(0.35) contrast(0.8) brightness(1.08) sepia(0.14)";

function Photo({ id, filter, alt }: { id: string; filter: string; alt: string }) {
  const [ready, setReady] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo(id, 1200)}
      alt={alt}
      draggable={false}
      onLoad={() => setReady(true)}
      ref={(el) => {
        if (el?.complete && el.naturalWidth && !ready) setReady(true);
      }}
      style={{
        display: "block",
        objectFit: "cover",
        filter,
        opacity: ready ? 1 : 0,
        transition: "opacity 400ms ease",
      }}
    />
  );
}

export default function CompareSliderDemo() {
  const [at, setAt] = useState(0);
  const scene = scenes[at];

  // Warm the cache so switching scenes never fades into an empty frame.
  useEffect(() => {
    scenes.forEach((s) => {
      const img = new Image();
      img.src = photo(s.id, 1200);
    });
  }, []);

  return (
    <div style={{ display: "grid", gap: 14, width: "100%", maxWidth: 460 }}>
      <CompareSlider
        sceneKey={scene.id}
        before={<Photo id={scene.id} filter={raw} alt={`${scene.name}, unedited`} />}
        after={<Photo id={scene.id} filter={scene.grade} alt={`${scene.name}, graded`} />}
        beforeLabel="Raw"
        afterLabel="Graded"
      />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "grid", minWidth: 0 }} aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={scene.id}
              initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
              transition={{ duration: 0.26, ease }}
              style={{ gridArea: "1 / 1" }}
            >
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--hv-ink)" }}>{scene.name}</div>
              <div style={{ fontSize: 12.5, color: "var(--hv-ink-3)" }}>{scene.note}</div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div role="radiogroup" aria-label="Photo" style={{ display: "flex", gap: 6 }}>
          {scenes.map((s, n) => {
            const on = n === at;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={s.name}
                onClick={() => setAt(n)}
                style={{
                  position: "relative",
                  width: 46,
                  height: 34,
                  padding: 0,
                  border: 0,
                  borderRadius: 9,
                  background: "var(--hv-sunken)",
                  cursor: "pointer",
                }}
              >
                {on && (
                  <motion.span
                    layoutId="compare-scene-ring"
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                    style={{ position: "absolute", inset: -3, borderRadius: 12, boxShadow: "0 0 0 1.5px var(--hv-ink)" }}
                  />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo(s.id, 160)}
                  alt=""
                  draggable={false}
                  style={{
                    display: "block",
                    width: "100%",
                    height: "100%",
                    borderRadius: 9,
                    objectFit: "cover",
                    filter: on ? s.grade : "saturate(0.6)",
                    opacity: on ? 1 : 0.75,
                    transform: on ? "scale(1)" : "scale(0.94)",
                    transition: "filter 300ms ease, opacity 300ms ease, transform 240ms cubic-bezier(0.23, 1, 0.32, 1)",
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
