"use client";

import type { CSSProperties } from "react";
import { FeatureSpotlight, type SpotlightFeature } from "./feature-spotlight";
import s from "./demo.module.css";

const i = (n: number) => ({ "--i": n }) as CSSProperties;

function Inbox() {
  const rows = [
    { who: "Maya", what: "Q3 plan, final draft", tag: "Today" },
    { who: "Leo", what: "Invoice #2041 paid", tag: "Auto" },
    { who: "Ana", what: "Can we move Friday?", tag: "Reply" },
  ];
  return (
    <div className={s.window}>
      <div className={s.bar}>
        <span /> <span /> <span />
      </div>
      {rows.map((r, n) => (
        <div key={r.who} className={s.row} style={i(n)}>
          <span className={s.avatar}>{r.who[0]}</span>
          <span className={s.rowText}>
            <b>{r.who}</b>
            {r.what}
          </span>
          <span className={s.tag}>{r.tag}</span>
        </div>
      ))}
    </div>
  );
}

function Insights() {
  const bars = [38, 54, 46, 70, 62, 88, 76];
  return (
    <div className={s.window}>
      <div className={s.stat}>
        <span>Weekly active</span>
        <b>12,480</b>
        <em>+18%</em>
      </div>
      <div className={s.bars}>
        {bars.map((h, n) => (
          <span key={n} style={{ ...i(n), height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

function Share() {
  const people = ["AK", "MR", "JS", "LT"];
  return (
    <div className={s.window}>
      <div className={s.share}>
        <span className={s.shareTitle}>Share “Launch plan”</span>
        <div className={s.faces}>
          {people.map((p, n) => (
            <span key={p} className={s.face} style={i(n)}>
              {p}
            </span>
          ))}
        </div>
        <div className={s.linkRow} style={i(4)}>
          <span>hovera.app/l/launch</span>
          <b>Copy</b>
        </div>
      </div>
    </div>
  );
}

const icon = (d: string) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const features: SpotlightFeature[] = [
  { id: "inbox", title: "One calm inbox", description: "Mail, mentions and invoices land in one list, sorted by what needs you first.", icon: icon("M2 9h3l1.5 2h3L11 9h3M2 9l2-5h8l2 5v3H2z"), visual: <Inbox /> },
  { id: "insights", title: "Insights that explain", description: "Every chart comes with the why, so the number never stands alone.", icon: icon("M3 13V8M8 13V3M13 13V6"), visual: <Insights /> },
  { id: "share", title: "Share in a click", description: "Invite the team or send a link. Access follows the doc, not the folder.", icon: icon("M10 3l3 3-3 3M13 6H7a4 4 0 0 0-4 4v2"), visual: <Share /> },
];

export default function FeatureSpotlightDemo() {
  return <FeatureSpotlight features={features} />;
}
