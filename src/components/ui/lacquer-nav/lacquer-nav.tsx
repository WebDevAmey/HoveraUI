"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import styles from "./lacquer-nav.module.css";

export type LacquerNavLink = {
  href: string;
  label: string;
  /** Colour of the glowing dot under this link when it is current. Defaults to the accent. */
  color?: string;
  /** A short chip after the label, such as "New". */
  badge?: string;
};

export type LacquerNavProps = Omit<HTMLAttributes<HTMLElement>, "onChange"> & {
  brand: { name: string; href?: string; icon?: ReactNode };
  links: LacquerNavLink[];
  /** The current link's href. Leave unset to let the bar track clicks itself. */
  value?: string;
  defaultValue?: string;
  /** Called when a link is chosen. Call `event.preventDefault()` to handle routing yourself. */
  onNavigate?: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
  /** Called with the query when the search field is submitted. Omit to hide search. */
  onSearch?: (query: string) => void;
  /** Open search with Cmd/Ctrl + K. Off by default so it never fights a site-wide shortcut. */
  hotkey?: boolean;
  cta?: { label: string; href?: string; onClick?: () => void };
  /** Lacquer is a dark glaze, porcelain a light one. */
  tone?: "lacquer" | "porcelain";
  /** Colour of the brand tile, the call to action and the default dot. */
  accent?: "violet" | "coral" | "ocean" | "lime";
};

type Box = { left: number; width: number };

/**
 * A floating glazed bar. A specular highlight follows the pointer across the glaze, a glass bead
 * glides between links, and the current link's dot stretches toward its next home before settling.
 */
export function LacquerNav({
  brand,
  links,
  value,
  defaultValue,
  onNavigate,
  onSearch,
  hotkey = false,
  cta,
  tone = "lacquer",
  accent = "violet",
  className,
  ...props
}: LacquerNavProps) {
  const id = useId();
  const [inner, setInner] = useState(defaultValue ?? links[0]?.href);
  const active = value ?? inner;

  const barRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const beadRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dotBox = useRef<Box | null>(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [keyFlash, setKeyFlash] = useState(false);

  const measure = useCallback((href: string | undefined): Box | null => {
    const list = listRef.current;
    const link = href
      ? list?.querySelector<HTMLElement>(`[data-href="${CSS.escape(href)}"]`)
      : null;
    if (!list || !link) return null;
    return { left: link.offsetLeft, width: link.offsetWidth };
  }, []);

  // Place the current-link dot. Moving right, the right edge leads and the left edge follows,
  // so the dot stretches toward its new home and then gathers itself up.
  useLayoutEffect(() => {
    const dot = dotRef.current;
    const box = measure(active);
    if (!dot) return;
    if (!box) {
      dot.dataset.hidden = "true";
      return;
    }
    delete dot.dataset.hidden;
    const link = links.find((item) => item.href === active);
    dot.style.setProperty("--dot", link?.color ?? "var(--accent)");
    const prev = dotBox.current;
    // Restart the stretch even when moving the same way twice in a row.
    dot.dataset.dir = "none";
    if (prev && prev.left !== box.left) {
      void dot.offsetWidth;
      dot.dataset.dir = box.left > prev.left ? "right" : "left";
    }
    const inset = Math.max(box.width / 2 - 9, 6);
    dot.style.setProperty("--l", `${box.left + inset}px`);
    dot.style.setProperty("--r", `${box.left + box.width - inset}px`);
    if (!prev) requestAnimationFrame(() => (dot.dataset.ready = "true"));
    dotBox.current = box;
  }, [active, links, measure]);

  // Keep the dot in place if the bar reflows, for example when search opens.
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const dot = dotRef.current;
      const box = measure(active);
      if (!dot || !box) return;
      const inset = Math.max(box.width / 2 - 9, 6);
      dot.dataset.dir = "none";
      dot.style.setProperty("--l", `${box.left + inset}px`);
      dot.style.setProperty("--r", `${box.left + box.width - inset}px`);
      dotBox.current = box;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [active, measure]);

  // The bead appears under the first link touched without sliding in from nowhere,
  // then glides between links while the pointer stays in the row.
  const showBead = (href: string) => {
    const bead = beadRef.current;
    const box = measure(href);
    if (!bead || !box) return;
    const fresh = bead.dataset.on !== "true";
    if (fresh) bead.dataset.instant = "true";
    bead.style.setProperty("--x", `${box.left}px`);
    bead.style.setProperty("--w", `${box.width}px`);
    if (fresh) {
      void bead.offsetWidth;
      delete bead.dataset.instant;
    }
    bead.dataset.on = "true";
  };

  const hideBead = () => {
    const bead = beadRef.current;
    if (bead) bead.dataset.on = "false";
  };

  // Specular highlight: the pointer position drives a soft light on the glaze and its rim.
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const bar = barRef.current;
    if (!bar || event.pointerType === "touch") return;
    const rect = bar.getBoundingClientRect();
    bar.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    bar.style.setProperty("--my", `${event.clientY - rect.top}px`);
    bar.style.setProperty(
      "--tilt",
      `${((event.clientX - rect.left) / rect.width - 0.5) * 2}`,
    );
    bar.dataset.lit = "true";
  };

  const onPointerLeave = () => {
    const bar = barRef.current;
    if (bar) bar.dataset.lit = "false";
  };

  const choose = (href: string, event: MouseEvent<HTMLAnchorElement>) => {
    onNavigate?.(href, event);
    if (value === undefined) setInner(href);
    setMenuOpen(false);
  };

  const openSearch = useCallback(() => {
    setSearchOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  useEffect(() => {
    if (!hotkey || !onSearch) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey))
        return;
      event.preventDefault();
      setKeyFlash(true);
      window.setTimeout(() => setKeyFlash(false), 160);
      openSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey, onSearch, openSearch]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim()) onSearch?.(query.trim());
  };

  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeSearch();
    }
  };

  // Close the mobile menu with Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <nav
      data-tone={tone}
      data-accent={accent}
      aria-label="Main"
      {...props}
      className={cn(styles.root, className)}
    >
      <div className={styles.frame}>
        <div
          ref={barRef}
          className={styles.bar}
          data-menu={menuOpen || undefined}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <span className={styles.rim} aria-hidden />
          <span className={styles.specular} aria-hidden />

          <a href={brand.href ?? "/"} className={styles.brand}>
            <span className={styles.tile} aria-hidden>
              {brand.icon ?? <DefaultMark />}
            </span>
            <span className={styles.brandName}>{brand.name}</span>
          </a>

          <span className={styles.divider} aria-hidden />

          <div ref={listRef} className={styles.track} onPointerLeave={hideBead}>
            <span ref={beadRef} className={styles.bead} aria-hidden />
            <span ref={dotRef} className={styles.dot} aria-hidden />
            <ul className={styles.links}>
              {links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    data-href={link.href}
                    aria-current={link.href === active ? "page" : undefined}
                    className={styles.link}
                    onPointerEnter={() => showBead(link.href)}
                    onFocus={() => showBead(link.href)}
                    onBlur={hideBead}
                    onClick={(event) => choose(link.href, event)}
                  >
                    {link.label}
                    {link.badge ? (
                      <span className={styles.badge}>{link.badge}</span>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {onSearch || cta ? (
            <span className={styles.divider} aria-hidden />
          ) : null}

          {onSearch ? (
            <form
              role="search"
              className={styles.search}
              data-open={searchOpen || undefined}
              onSubmit={submit}
            >
              <button
                type="button"
                className={styles.searchButton}
                aria-label="Search"
                aria-expanded={searchOpen}
                aria-controls={`${id}-search`}
                onClick={() =>
                  searchOpen ? inputRef.current?.focus() : openSearch()
                }
              >
                <SearchIcon />
              </button>
              <input
                ref={inputRef}
                id={`${id}-search`}
                type="search"
                className={styles.input}
                placeholder="Search…"
                value={query}
                tabIndex={searchOpen ? 0 : -1}
                aria-hidden={!searchOpen}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onSearchKey}
                onBlur={() => {
                  if (!query) setSearchOpen(false);
                }}
              />
              {hotkey ? (
                <kbd
                  className={styles.kbd}
                  data-flash={keyFlash || undefined}
                  aria-hidden
                >
                  {searchOpen ? (
                    "esc"
                  ) : (
                    <>
                      <span>{isMac ? "⌘" : "Ctrl"}</span>
                      <span>K</span>
                    </>
                  )}
                </kbd>
              ) : null}
            </form>
          ) : null}

          {cta ? (
            cta.href ? (
              <a href={cta.href} className={styles.cta} onClick={cta.onClick}>
                <span className={styles.ctaShine} aria-hidden />
                <span>{cta.label}</span>
                <Arrow />
              </a>
            ) : (
              <button
                type="button"
                className={styles.cta}
                onClick={cta.onClick}
              >
                <span className={styles.ctaShine} aria-hidden />
                <span>{cta.label}</span>
                <Arrow />
              </button>
            )
          ) : null}

          <button
            type="button"
            className={styles.menuButton}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls={`${id}-menu`}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
          </button>
        </div>

        <div
          id={`${id}-menu`}
          className={styles.sheet}
          data-open={menuOpen || undefined}
          inert={!menuOpen}
        >
          <ul>
            {links.map((link, i) => (
              <li key={link.href} style={{ "--i": i } as CSSProperties}>
                <a
                  href={link.href}
                  aria-current={link.href === active ? "page" : undefined}
                  className={styles.sheetLink}
                  style={
                    { "--dot": link.color ?? "var(--accent)" } as CSSProperties
                  }
                  onClick={(event) => choose(link.href, event)}
                >
                  <span className={styles.sheetDot} aria-hidden />
                  {link.label}
                  {link.badge ? (
                    <span className={styles.badge}>{link.badge}</span>
                  ) : null}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </nav>
  );
}

function DefaultMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none">
      <path
        d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z"
        fill="currentColor"
      />
      <circle cx="18" cy="18" r="1.6" fill="currentColor" opacity="0.8" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="m10.25 10.25 3 3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Arrow() {
  return (
    <svg className={styles.arrow} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        className={styles.arrowStem}
        d="M3.5 8h8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M8.5 4.5 12 8l-3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
