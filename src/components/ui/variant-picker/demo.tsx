"use client";

import { VariantPicker, type VariantColor } from "./variant-picker";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function Mug({ color }: { color: VariantColor }) {
  return (
    <svg width="150" height="140" viewBox="0 0 150 140" aria-hidden="true">
      <defs>
        <linearGradient id={`mug-${color.id}`} x1="0" x2="1">
          <stop offset="0" stopColor={color.hex} stopOpacity="0.82" />
          <stop offset="0.45" stopColor={color.hex} />
          <stop offset="1" stopColor={color.hex} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <path d="M104 46c18 0 26 10 26 24s-10 26-28 26" fill="none" stroke={color.hex} strokeWidth="11" strokeLinecap="round" />
      <path d="M104 46c18 0 26 10 26 24s-10 26-28 26" fill="none" stroke="rgb(0 0 0 / 0.12)" strokeWidth="11" strokeLinecap="round" />
      <path d="M26 30h84v70c0 12-10 22-22 22H48c-12 0-22-10-22-22V30Z" fill={`url(#mug-${color.id})`} />
      <ellipse cx="68" cy="30" rx="42" ry="7" fill={color.hex} />
      <ellipse cx="68" cy="30" rx="36" ry="5" fill="rgb(0 0 0 / 0.28)" />
      <rect x="36" y="42" width="7" height="58" rx="3.5" fill="rgb(255 255 255 / 0.32)" />
    </svg>
  );
}

export default function VariantPickerDemo() {
  return (
    <VariantPicker
      name="Stoneware mug"
      colors={[
        { id: "clay", name: "Terracotta", hex: "#c8643f" },
        { id: "sage", name: "Sage", hex: "#7d9a7e" },
        { id: "ink", name: "Midnight", hex: "#2c3550" },
        { id: "bone", name: "Bone", hex: "#e4dccd" },
      ]}
      sizes={[
        { id: "s", label: "8 oz", price: 24 },
        { id: "m", label: "12 oz", price: 28, left: 3 },
        { id: "l", label: "16 oz", price: 32, soldOut: true },
      ]}
      renderPreview={(color) => <Mug color={color} />}
      onAdd={() => wait(250)}
      onCheckout={() => wait(900)}
    />
  );
}
