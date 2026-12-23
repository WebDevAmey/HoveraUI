"use client";

import "@fontsource-variable/mona-sans/wdth.css";
import "./quest.css";
import { useEffect, useMemo } from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { GearSixIcon } from "./parts/icons";
import { Composer } from "./parts/composer";
import { DragLayer } from "./parts/drag";
import { EventCard } from "./parts/event-card";
import { Header, Ribbon } from "./parts/header";
import { MonthView, YearView } from "./parts/month-year";
import { Overlays } from "./parts/overlays";
import { NAV, Panel, Sidebar } from "./parts/side";
import { TimeGrid } from "./parts/time-grid";
import { paint } from "./lib/fx";
import { range, startOfWeek, toKey } from "./lib/time";
import { Insights } from "./screens/insights";
import { Team } from "./screens/team";
import { TimeOff } from "./screens/time-off";
import { go, step, ui, useSettings, useStore, useUI, useWidth, type View } from "./store";

function Calendar() {
  const { view, date } = useUI(),
    { ws } = useSettings(),
    small = useWidth() < 760;
  const days = useMemo(() => (view === "day" ? [date] : small ? range(date, 3) : range(startOfWeek(date, ws), 7)), [view, date, ws, small]);
  return (
    <div className="page">
      <Header days={days} />
      {view !== "year" && <Ribbon />}
      {view === "month" ? <MonthView /> : view === "year" ? <YearView /> : <TimeGrid days={days} />}
      <Composer />
    </div>
  );
}
function useKeys() {
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement,
        typing = t.matches("input,textarea,select,[contenteditable]"),
        mod = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase(),
        s = useUI.getState();
      if (mod && k === "k") {
        e.preventDefault();
        ui({ overlay: s.overlay === "palette" ? null : "palette", open: null });
        return;
      }
      if (typing || s.overlay || s.focus || s.drag) return;
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) useStore.getState().redo();
        else useStore.getState().undo();
        return;
      }
      if (mod || e.altKey) return;
      const views: Record<string, View> = { d: "day", w: "week", m: "month", y: "year" };
      if (k === "?") ui({ overlay: "help" });
      else if (k === "escape") ui({ panel: false });
      else if (s.open) return;
      else if (views[k]) ui({ page: "calendar", view: views[k], dir: 0 });
      else if (k === "t") go(toKey(new Date()), true);
      else if (k === "n") {
        e.preventDefault();
        ui({ page: "calendar" });
        setTimeout(() => document.getElementById("composer")?.focus());
      } else if (k === "arrowleft" && s.page === "calendar" && t.getAttribute("role") !== "slider") step(-1, true);
      else if (k === "arrowright" && s.page === "calendar" && t.getAttribute("role") !== "slider") step(1, true);
      else if ((k === "arrowleft" || k === "arrowright") && t.classList.contains("ribbon-b")) step(k === "arrowleft" ? -1 : 1, true);
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);
}
/** Quest, a calendar workspace. It reads the clock and localStorage as it renders, so load it in the browser only. */
export function Quest() {
  const { page, panel } = useUI();
  useKeys();
  useEffect(paint, []);
  return (
    <MotionConfig reducedMotion="user">
      <div className={`app p-${page}`}>
        <Sidebar />
        <main className="canvas" key={page}>
          {page === "calendar" ? <Calendar /> : page === "team" ? <Team /> : page === "timeoff" ? <TimeOff /> : <Insights />}
        </main>
        {page === "calendar" && <Panel />}
        {panel && <div className="veil" onClick={() => ui({ panel: false })} />}
        <nav className="tabs" aria-label="Main">
          {NAV.map(({ id, name, Icon }) => (
            <button key={id} aria-current={page === id ? "page" : undefined} onClick={() => ui({ page: id, open: null })}>
              <Icon weight={page === id ? "fill" : "regular"} />
              {name}
            </button>
          ))}
          <button onClick={() => ui({ overlay: "settings" })}>
            <GearSixIcon />
            Settings
          </button>
        </nav>
      </div>
      <EventCard />
      <Overlays />
      <DragLayer />
      <Toaster
        position="bottom-center"
        offset={{ bottom: 88 }}
        mobileOffset={{ bottom: 150 }}
        gap={8}
        toastOptions={{ unstyled: true, classNames: { toast: "toast", actionButton: "toast-a" } }}
      />
    </MotionConfig>
  );
}
