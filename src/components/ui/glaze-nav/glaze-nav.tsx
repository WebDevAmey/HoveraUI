"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  type Transition,
} from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./glaze-nav.module.css";

export type GlazeNavItem = {
  label: string;
  href: string;
  description?: string;
  icon?: ReactNode;
};

export type GlazeNavLink = {
  label: string;
  /** Where the link goes. Leave it out when the link only opens a menu of items. */
  href?: string;
  /** Turns the link into a menu that opens on hover, click or keyboard. */
  items?: GlazeNavItem[];
};

export type GlazeNavProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  brand: { label: ReactNode; href?: string; mark?: ReactNode };
  links: GlazeNavLink[];
  /** href of the current page. Its link carries a small lit dot. */
  active?: string;
  /** Shows the search button. ⌘K or Ctrl+K also calls it. */
  onSearch?: () => void;
  cta?: { label: ReactNode; href?: string; onClick?: () => void };
  tone?: "dark" | "light";
  /** Slides the bar away while reading down and brings it back on the way up. */
  hideOnScroll?: boolean;
  /** A hairline along the bottom of the bar that fills as the page is read. */
  progress?: boolean;
  /** The element that scrolls, when it is not the window. */
  scrollContainer?: RefObject<HTMLElement | null>;
  /** Called for every link before the browser follows it. Call event.preventDefault() for client routing. */
  onNavigate?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
};

const glide: Transition = { type: "spring", stiffness: 520, damping: 42, mass: 0.6 };
const morph: Transition = { type: "spring", stiffness: 380, damping: 36, mass: 0.8 };
const ease = [0.23, 1, 0.32, 1] as const;

const OPEN_DELAY = 70;
const CLOSE_DELAY = 160;

/**
 * A floating, glazed navigation bar: a highlight that glides under the pointer, menus that morph
 * from one to the next, a ⌘K search key, a bar that steps aside while reading and a sheet on phones.
 */
export function GlazeNav({
  brand,
  links,
  active,
  onSearch,
  cta,
  tone = "dark",
  hideOnScroll = true,
  progress = false,
  scrollContainer,
  onNavigate,
  className,
  ...props
}: GlazeNavProps) {
  const id = useId();
  const barRef = useRef<HTMLDivElement>(null);
  const triggers = useRef<(HTMLElement | null)[]>([]);
  const openTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);

  const [hovered, setHovered] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ index: number; dir: number } | null>(null);
  const [anchor, setAnchor] = useState(0);
  const [barWidth, setBarWidth] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number; instant: boolean } | null>(null);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const [sheet, setSheet] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [keyDown, setKeyDown] = useState(false);

  // Scroll: lift the shadow once the page moves, step aside while reading down, return on the way up.
  const { scrollY, scrollYProgress } = useScroll(scrollContainer ? { container: scrollContainer } : undefined);
  const fill = useSpring(scrollYProgress, { stiffness: 260, damping: 40, mass: 0.4 });
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 8);
    if (!hideOnScroll || menu || sheet) return;
    if (y > prev + 2 && y > 140) setHidden(true);
    else if (y < prev - 6 || y < 140) setHidden(false);
  });

  const clearTimers = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
  };

  const place = useCallback((index: number) => {
    const bar = barRef.current;
    const trigger = triggers.current[index];
    if (!bar || !trigger) return;
    const b = bar.getBoundingClientRect();
    const t = trigger.getBoundingClientRect();
    setBarWidth(b.width);
    setAnchor(t.left - b.left + t.width / 2);
  }, []);

  const openMenu = useCallback(
    (index: number) => {
      clearTimers();
      place(index);
      setMenu((current) => {
        if (current?.index === index) return current;
        return { index, dir: current ? Math.sign(index - current.index) : 0 };
      });
    },
    [place],
  );

  const closeMenu = useCallback((delay = CLOSE_DELAY) => {
    clearTimers();
    if (delay === 0) {
      setMenu(null);
      setSize(null);
      return;
    }
    closeTimer.current = window.setTimeout(() => {
      setMenu(null);
      setSize(null);
    }, delay);
  }, []);

  // Hover intent: a short wait before the first menu opens, none when moving between open menus.
  const intendMenu = (index: number) => {
    clearTimers();
    if (menu) openMenu(index);
    else openTimer.current = window.setTimeout(() => openMenu(index), OPEN_DELAY);
  };

  // The panel takes the size of whatever it shows, measured live.
  useEffect(() => {
    if (!content) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0];
      const w = box ? box.inlineSize : entry.contentRect.width;
      const h = box ? box.blockSize : entry.contentRect.height;
      setSize((current) => ({ w, h, instant: current === null }));
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [content]);

  useEffect(() => () => clearTimers(), []);

  // ⌘K / Ctrl+K opens search. The key caps dip for a beat so the shortcut feels heard.
  useEffect(() => {
    if (!onSearch) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setKeyDown(true);
        window.setTimeout(() => setKeyDown(false), 140);
        onSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSearch]);

  const follow = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    onNavigate?.(href, event);
    closeMenu(0);
    setSheet(false);
  };

  const open = menu ? links[menu.index] : null;
  const half = size ? size.w / 2 : 0;
  const x = size && barWidth >= size.w ? Math.min(Math.max(anchor, half), barWidth - half) : anchor;

  return (
    <MotionConfig reducedMotion="user">
      <header
        className={cn(styles.root, className)}
        data-tone={tone}
        data-scrolled={scrolled || undefined}
        onFocusCapture={() => setHidden(false)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          if (menu) {
            const index = menu.index;
            closeMenu(0);
            triggers.current[index]?.focus();
          } else if (sheet) setSheet(false);
        }}
        {...props}
      >
        <motion.div
          className={styles.frame}
          initial={false}
          animate={{ y: hidden ? "-130%" : "0%", opacity: hidden ? 0 : 1 }}
          transition={{ duration: hidden ? 0.28 : 0.42, ease }}
        >
          <div ref={barRef} className={styles.bar}>
            <a className={styles.brand} href={brand.href ?? "/"} onClick={follow(brand.href ?? "/")}>
              {brand.mark ? (
                <span className={styles.tile} aria-hidden>
                  {brand.mark}
                </span>
              ) : null}
              <span className={styles.brandLabel}>{brand.label}</span>
            </a>

            <span className={styles.divider} aria-hidden />

            <nav
              aria-label="Main"
              className={styles.nav}
              onPointerLeave={() => {
                setHovered(null);
                if (menu) closeMenu();
                else clearTimers();
              }}
            >
              <ul className={styles.list}>
                {links.map((link, index) => {
                  const isActive =
                    active !== undefined &&
                    (link.href === active || link.items?.some((item) => item.href === active));
                  const isOpen = menu?.index === index;
                  const inner = (
                    <>
                      <AnimatePresence>
                        {hovered === index || isOpen ? (
                          <motion.span
                            layoutId={`${id}-hover`}
                            className={styles.hover}
                            initial={{ opacity: 0, scale: 0.94 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.14 } }}
                            transition={glide}
                            aria-hidden
                          />
                        ) : null}
                      </AnimatePresence>
                      <span className={styles.linkLabel}>{link.label}</span>
                      {link.items ? (
                        <svg className={styles.chevron} viewBox="0 0 12 12" aria-hidden>
                          <path d="M3 4.75 6 7.75l3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : null}
                      {isActive ? (
                        <motion.span layoutId={`${id}-active`} className={styles.dot} transition={glide} aria-hidden />
                      ) : null}
                    </>
                  );

                  return (
                    <li
                      key={link.label}
                      onPointerEnter={(event) => {
                        if (event.pointerType === "touch") return;
                        setHovered(index);
                        if (link.items) intendMenu(index);
                        else if (menu) closeMenu();
                      }}
                    >
                      {link.items ? (
                        <button
                          ref={(el) => {
                            triggers.current[index] = el;
                          }}
                          type="button"
                          className={styles.link}
                          data-open={isOpen || undefined}
                          data-active={isActive || undefined}
                          aria-expanded={isOpen}
                          aria-controls={`${id}-panel`}
                          onFocus={() => setHovered(index)}
                          onClick={() => (isOpen ? closeMenu(0) : openMenu(index))}
                          onKeyDown={(event) => {
                            if (event.key === "ArrowDown") {
                              event.preventDefault();
                              openMenu(index);
                              window.requestAnimationFrame(() =>
                                document.getElementById(`${id}-panel`)?.querySelector<HTMLElement>("a")?.focus(),
                              );
                            }
                          }}
                        >
                          {inner}
                        </button>
                      ) : (
                        <a
                          ref={(el) => {
                            triggers.current[index] = el;
                          }}
                          className={styles.link}
                          href={link.href}
                          data-active={isActive || undefined}
                          aria-current={isActive ? "page" : undefined}
                          onFocus={() => {
                            setHovered(index);
                            if (menu) closeMenu(0);
                          }}
                          onClick={follow(link.href ?? "#")}
                        >
                          {inner}
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>

              <AnimatePresence>
                {open?.items ? (
                  <motion.div
                    key="panel"
                    className={styles.anchor}
                    initial={{ x }}
                    animate={{ x }}
                    transition={size?.instant ? { duration: 0 } : morph}
                  >
                    <motion.div
                      id={`${id}-panel`}
                      className={styles.panel}
                      initial={{ opacity: 0, scale: 0.96, y: -6 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        y: 0,
                        ...(size ? { width: size.w, height: size.h } : {}),
                      }}
                      exit={{ opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.14, ease } }}
                      transition={{
                        default: { duration: 0.2, ease },
                        width: size?.instant ? { duration: 0 } : morph,
                        height: size?.instant ? { duration: 0 } : morph,
                      }}
                      onPointerEnter={() => clearTimers()}
                      onBlur={(event) => {
                        const next = event.relatedTarget as Node | null;
                        if (!next || !event.currentTarget.closest("nav")?.contains(next)) closeMenu(0);
                      }}
                    >
                      <AnimatePresence mode="popLayout" initial={false} custom={menu?.dir ?? 0}>
                        <motion.div
                          key={menu?.index}
                          ref={(el) => {
                            if (el) setContent(el);
                          }}
                          className={styles.panelContent}
                          custom={menu?.dir ?? 0}
                          variants={{
                            enter: (dir: number) => ({ opacity: 0, x: dir * 28 }),
                            center: { opacity: 1, x: 0 },
                            leave: (dir: number) => ({ opacity: 0, x: dir * -28 }),
                          }}
                          initial="enter"
                          animate="center"
                          exit="leave"
                          transition={{ duration: 0.24, ease }}
                        >
                          <ul className={styles.items}>
                            {open.items.map((item) => (
                              <li key={item.href}>
                                <a
                                  className={styles.item}
                                  href={item.href}
                                  aria-current={item.href === active ? "page" : undefined}
                                  onClick={follow(item.href)}
                                >
                                  {item.icon ? (
                                    <span className={styles.itemIcon} aria-hidden>
                                      {item.icon}
                                    </span>
                                  ) : null}
                                  <span className={styles.itemText}>
                                    <span className={styles.itemLabel}>
                                      {item.label}
                                      <svg className={styles.itemArrow} viewBox="0 0 12 12" aria-hidden>
                                        <path d="M3.5 6h5M6.5 3.5 9 6 6.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                                      </svg>
                                    </span>
                                    {item.description ? <span className={styles.itemDescription}>{item.description}</span> : null}
                                  </span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      </AnimatePresence>
                    </motion.div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </nav>

            <div className={styles.actions}>
              {onSearch ? (
                <button type="button" className={styles.search} onClick={onSearch} aria-label="Search" aria-keyshortcuts="Meta+K Control+K">
                  <svg viewBox="0 0 16 16" className={styles.searchIcon} aria-hidden>
                    <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <path d="m10.25 10.25 3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  <kbd className={styles.kbd} data-down={keyDown || undefined}>
                    <span>⌘</span>
                    <span>K</span>
                  </kbd>
                </button>
              ) : null}

              {cta ? (
                cta.href ? (
                  <a className={styles.cta} href={cta.href} onClick={(event) => { cta.onClick?.(); follow(cta.href!)(event); }}>
                    <span>{cta.label}</span>
                    <CtaArrow />
                  </a>
                ) : (
                  <button type="button" className={styles.cta} onClick={cta.onClick}>
                    <span>{cta.label}</span>
                    <CtaArrow />
                  </button>
                )
              ) : null}

              <button
                type="button"
                className={styles.menuButton}
                data-open={sheet || undefined}
                aria-expanded={sheet}
                aria-controls={`${id}-sheet`}
                aria-label={sheet ? "Close menu" : "Open menu"}
                onClick={() => setSheet((value) => !value)}
              >
                <span className={styles.burger} aria-hidden>
                  <span />
                  <span />
                </span>
              </button>
            </div>

            {progress ? <motion.span className={styles.progress} style={{ scaleX: fill }} aria-hidden /> : null}
          </div>

          <AnimatePresence>
            {sheet ? (
              <motion.div
                id={`${id}-sheet`}
                className={styles.sheet}
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.16, ease } }}
                transition={{ duration: 0.3, ease }}
              >
                <ul className={styles.sheetList}>
                  {links.map((link) => (
                    <li key={link.label}>
                      {link.href ? (
                        <a
                          className={styles.sheetLink}
                          href={link.href}
                          aria-current={link.href === active ? "page" : undefined}
                          onClick={follow(link.href)}
                        >
                          {link.label}
                        </a>
                      ) : (
                        <span className={styles.sheetHeading}>{link.label}</span>
                      )}
                      {link.items ? (
                        <ul className={styles.sheetItems}>
                          {link.items.map((item) => (
                            <li key={item.href}>
                              <a
                                className={styles.sheetItem}
                                href={item.href}
                                aria-current={item.href === active ? "page" : undefined}
                                onClick={follow(item.href)}
                              >
                                {item.icon ? (
                                  <span className={styles.itemIcon} aria-hidden>
                                    {item.icon}
                                  </span>
                                ) : null}
                                {item.label}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.div>
      </header>
    </MotionConfig>
  );
}

function CtaArrow() {
  return (
    <svg className={styles.ctaArrow} viewBox="0 0 12 12" aria-hidden>
      <path d="M2.5 6h6.5M6.5 3.25 9.25 6 6.5 8.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
