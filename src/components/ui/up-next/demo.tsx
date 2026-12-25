"use client";

import type { ReactNode } from "react";
import { UpNext, useUpNext, type Track } from "./up-next";

const Sleeve = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {children}
  </svg>
);

const row = (n: number) => Array.from({ length: n }, (_, i) => i);

const lowTide = (
  <Sleeve>
    <path fill="#f6d9b8" d="M0 0h100v100H0z" />
    <circle cx="66" cy="34" r="15" fill="#e8603c" />
    {["#8cc4c4", "#4d9aa6", "#256f86", "#134a66", "#0b2c45"].map((c, i) => (
      <path key={c} fill={c} d={`M0 ${44 + i * 12} q12.500 ${i % 2 ? 7 : -7} 25 0 t25 0 t25 0 t25 0 V100 H0z`} />
    ))}
  </Sleeve>
);

const lanterns = (
  <Sleeve>
    <path fill="#2a1220" d="M0 0h100v100H0z" />
    <path d="M24 0v30M62 0v22M77 0v56M38 0v68M66 0v88" stroke="#7a3b3a" strokeWidth=".8" />
    {[
      [24, 30, 13, "#f2a03d"],
      [62, 22, 9, "#e4572e"],
      [77, 56, 15, "#f7c566"],
      [38, 68, 17, "#e4572e"],
      [66, 88, 8, "#f2a03d"],
    ].map(([x, y, r, c]) => (
      <g key={`${x}`} fill={`${c}`}>
        <ellipse cx={x} cy={y} rx={r} ry={Number(r) * 1.2} />
        {[-0.5, 0, 0.5].map((k) => (
          <path key={k} d={`M${Number(x) - Number(r)} ${Number(y) + Number(r) * k}h${Number(r) * 2}`} stroke="#2a1220" strokeOpacity=".35" />
        ))}
      </g>
    ))}
  </Sleeve>
);

const secondFloor = (
  <Sleeve>
    <path fill="#3d3a8c" d="M0 0h100v100H0z" />
    {row(6).map((i) => (
      <path key={i} fill={i % 2 ? "#c9b8ff" : "#ff8f6b"} d={`M${i * 16} ${100 - i * 15}h100v-15H${i * 16}z`} />
    ))}
    <circle cx="27" cy="27" r="11" fill="#ffd9a0" />
  </Sleeve>
);

const greenhouse = (
  <Sleeve>
    <path fill="#e9efcf" d="M0 0h100v100H0z" />
    {row(5).map((i) => (
      <g key={i} fill={i % 2 ? "#2f7d4f" : "#79b35a"} transform={`translate(${i * 22 + 6} 100) rotate(${(i - 2) * 7})`}>
        <path d="M0 0C-20 -26 -14 -62 0 -82C14 -62 20 -26 0 0z" />
        <path d="M0 0V-70" stroke="#e9efcf" strokeWidth="1.200" />
      </g>
    ))}
    <circle cx="82" cy="17" r="8" fill="#f0b93a" />
  </Sleeve>
);

const nightBus = (
  <Sleeve>
    <path fill="#101725" d="M0 0h100v100H0z" />
    {row(9).map((i) => (
      <path key={i} d={`M-10 ${14 + i * 9}L110 ${-6 + i * 15}`} stroke={["#ff4f5e", "#ffd166", "#4cc9f0"][i % 3]} strokeWidth={1.4 + (i % 4) * 1.3} strokeLinecap="round" />
    ))}
  </Sleeve>
);

const honeycomb = (
  <Sleeve>
    <path fill="#d98a1f" d="M0 0h100v100H0z" />
    {row(20).map((i) => {
      const [c, r] = [i % 4, Math.floor(i / 4)];
      return <path key={i} fill={["#f6c453", "#fbe3a1", "#8f4a12", "#f6c453", "#e9a63a"][(i * 3) % 5]} d="M0 -13 11.300 -6.500V6.500L0 13 -11.300 6.500V-6.500z" transform={`translate(${c * 26 + (r % 2 ? 24 : 11)} ${r * 22.500 + 5})`} />;
    })}
  </Sleeve>
);

const songs: Track[] = [
  { id: "tide", title: "Low Tide", artist: "Marlo Venn", seconds: 214, color: "#3f9fb5", art: lowTide },
  { id: "lanterns", title: "Paper Lanterns", artist: "The Quiet Hours", seconds: 187, color: "#d9603a", art: lanterns },
  { id: "floor", title: "Second Floor", artist: "Ada Corvin", seconds: 241, color: "#7a6be0", art: secondFloor },
  { id: "green", title: "Greenhouse", artist: "Niko Aramaki", seconds: 198, color: "#6aa84f", art: greenhouse },
];
const more: Track[] = [
  { id: "bus", title: "Night Bus Home", artist: "Oda Lund", seconds: 226, color: "#4a6fd0", art: nightBus },
  { id: "comb", title: "Honeycomb", artist: "Fenwick & Rue", seconds: 173, color: "#d99a2b", art: honeycomb },
];
const shelf = [more[0], more[1], songs[3], songs[1]];

function Library() {
  const { play, now } = useUpNext();
  return (
    <div className="px-5 pt-7">
      <h3 className="text-[24px] font-semibold tracking-[-0.025em]">Saturday</h3>
      <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
        {shelf.map((song) => (
          <li key={song.id}>
            <button type="button" aria-label={`Play ${song.title}`} onClick={() => play(song)} className="block w-full cursor-pointer text-left transition-[scale] duration-150 active:scale-[0.97]">
              <span className="block aspect-square overflow-hidden rounded-[16px] [&>svg]:size-full">{song.art}</span>
              <span className="mt-2 block truncate text-[14px] font-medium">{song.title}</span>
              <span className="block truncate text-[13px] text-ink-2">{now.id === song.id ? "On now" : song.artist}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function UpNextDemo() {
  return (
    <UpNext tracks={[...songs, ...more]} defaultView="full">
      <Library />
    </UpNext>
  );
}
