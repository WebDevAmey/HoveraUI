"use client";

import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./avatar-stack.module.css";

export type Person = {
  id: string;
  name: string;
  role?: string;
  /** Image URL. Initials on a soft gradient are shown without one. */
  src?: string;
  color?: string;
  online?: boolean;
};

export type AvatarStackProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
> & {
  people: Person[];
  /** How many faces show before the rest fold into a +N chip. */
  max?: number;
  /** Face size in pixels. */
  size?: number;
  /** Pass to show an invite button at the end of the row. */
  onInvite?: () => void;
};

const ease = [0.23, 1, 0.32, 1] as const;
const glide = {
  type: "spring",
  stiffness: 360,
  damping: 32,
  mass: 0.9,
} as const;
const tints = [
  "#e07a5f",
  "#3d7dd8",
  "#8a5cd6",
  "#2a9d6f",
  "#d79a2b",
  "#d14d7b",
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Who's here, as overlapping faces. Pointing at the row fans it open, the face
 * under the pointer rises while its neighbours lean away, one name tag glides
 * between faces, and +N deals the rest of the group out of the chip.
 */
export function AvatarStack({
  people,
  max = 4,
  size = 40,
  onInvite,
  className,
  style,
  ...props
}: AvatarStackProps) {
  const [open, setOpen] = useState(false);
  const [spread, setSpread] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

  const shown = open ? people : people.slice(0, max);
  const hidden = Math.max(0, people.length - max);
  const wide = spread || open;
  const step = wide ? size + 6 : size - 12;
  const hoverAt = shown.findIndex((p) => p.id === hover);
  const active = hoverAt >= 0 ? shown[hoverAt] : undefined;
  // The tag keeps its last name while it fades out, so it doesn't shrink empty.
  const [label, setLabel] = useState(active);
  if (active && active !== label) setLabel(active);

  // Neighbours of the hovered face lean away from it, a little.
  const lean = (n: number) =>
    hoverAt < 0 || !wide ? 0 : n < hoverAt ? -3 : n > hoverAt ? 3 : 0;
  const xs = shown.map((_, n) => n * step + lean(n));
  const chipX = shown.length * step + lean(shown.length);
  const fold = max * (size - 12);
  const lastX = hidden > 0 ? chipX : (xs[xs.length - 1] ?? 0);
  const inviteX = lastX + size + 8;
  const width = onInvite ? inviteX + size : lastX + size;

  const tagX = useMotionValue(0);
  const tagShown = useRef(false);
  const target = active ? (xs[hoverAt] ?? 0) + size / 2 : null;

  useEffect(() => {
    if (target === null) {
      tagShown.current = false;
      return;
    }
    if (!tagShown.current) {
      tagX.jump(target);
      tagShown.current = true;
      return;
    }
    const controls = animate(tagX, target, glide);
    return () => controls.stop();
  }, [target, tagX]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(styles.root, className)}
        style={{ ["--as-size" as string]: `${size}px`, ...style }}
        onPointerEnter={() => setSpread(true)}
        onPointerLeave={() => {
          setSpread(false);
          setHover(null);
        }}
        {...props}
      >
        <div className={styles.stage}>
          <motion.ul
            className={styles.row}
            aria-label={`${people.length} people`}
            initial={false}
            animate={{ width }}
            transition={glide}
          >
            <AnimatePresence initial={false}>
              {shown.map((p, n) => {
                const tint = p.color ?? tints[n % tints.length];
                const up = hover === p.id;
                const late = n >= max;
                return (
                  <motion.li
                    key={p.id}
                    className={styles.item}
                    style={{ zIndex: up ? 60 : shown.length - n }}
                    initial={{ x: late ? fold : -14, opacity: 0, scale: 0.7 }}
                    animate={{ x: xs[n], opacity: 1, scale: 1 }}
                    exit={{
                      x: late ? fold : xs[n],
                      opacity: 0,
                      scale: 0.7,
                      transition: { duration: 0.18, ease },
                    }}
                    transition={{
                      ...glide,
                      delay: late && open ? (n - max) * 0.035 : 0,
                    }}
                  >
                    <motion.button
                      type="button"
                      className={styles.face}
                      aria-label={p.role ? `${p.name}, ${p.role}` : p.name}
                      onPointerEnter={() => setHover(p.id)}
                      onFocus={() => setHover(p.id)}
                      onBlur={() => setHover(null)}
                      animate={{ y: up ? -5 : 0, scale: up ? 1.08 : 1 }}
                    whileTap={{ scale: 1 }}
                      transition={glide}
                      data-up={up || undefined}
                      style={{ ["--as-tint" as string]: tint }}
                    >
                      {p.src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.src}
                          alt=""
                          draggable={false}
                          loading="lazy"
                        />
                      ) : (
                        <span>{initials(p.name)}</span>
                      )}
                      {p.online && (
                        <span className={styles.online} aria-hidden="true" />
                      )}
                    </motion.button>
                  </motion.li>
                );
              })}

              {hidden > 0 && (
                <motion.li
                  key="__more"
                  className={styles.item}
                  style={{ zIndex: 0 }}
                  initial={false}
                  animate={{ x: chipX }}
                  transition={glide}
                >
                  <button
                    type="button"
                    className={styles.more}
                    aria-expanded={open}
                    aria-label={open ? "Show fewer" : `Show ${hidden} more`}
                    onClick={() => setOpen((o) => !o)}
                    onPointerEnter={() => setHover(null)}
                    onFocus={() => setHover(null)}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={open ? "less" : "more"}
                        initial={{
                          opacity: 0,
                          scale: 0.6,
                          filter: "blur(3px)",
                        }}
                        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                        exit={{ opacity: 0, scale: 0.6, filter: "blur(3px)" }}
                        transition={{ duration: 0.2, ease }}
                      >
                        {open ? (
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M10 4 6 8l4 4" />
                          </svg>
                        ) : (
                          `+${hidden}`
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                </motion.li>
              )}

              {onInvite && (
                <motion.li
                  key="__invite"
                  className={styles.item}
                  style={{ zIndex: 0 }}
                  initial={false}
                  animate={{ x: inviteX }}
                  transition={glide}
                >
                  <button
                    type="button"
                    className={styles.invite}
                    onClick={onInvite}
                    onPointerEnter={() => setHover(null)}
                    onFocus={() => setHover(null)}
                    aria-label="Invite someone"
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M8 3.5v9M3.5 8h9" />
                    </svg>
                  </button>
                </motion.li>
              )}
            </AnimatePresence>
          </motion.ul>

          <motion.div
            className={styles.tagAnchor}
            style={{ x: tagX }}
            aria-hidden={!active}
          >
            <motion.div
              className={styles.tag}
              role="tooltip"
              initial={false}
              animate={
                active
                  ? { opacity: 1, y: 0, scale: 1 }
                  : { opacity: 0, y: 6, scale: 0.94 }
              }
              transition={{ duration: 0.18, ease }}
            >
              <div className={styles.tagBox}>
                <AnimatePresence mode="popLayout" initial={false}>
                  {label && (
                    <motion.span
                      key={label.id}
                      className={styles.tagText}
                      initial={{ opacity: 0, filter: "blur(4px)" }}
                      animate={{ opacity: 1, filter: "blur(0px)" }}
                      exit={{
                        opacity: 0,
                        filter: "blur(4px)",
                        transition: { duration: 0.1 },
                      }}
                      transition={{ duration: 0.22, ease }}
                    >
                      <strong>{label.name}</strong>
                      {label.role && <em>{label.role}</em>}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </MotionConfig>
  );
}
