"use client";

import { useState } from "react";
import { FoldSelect, type FoldSelectOption } from "./fold-select";

const statuses: FoldSelectOption[] = [
  { value: "backlog", label: "Backlog", hue: "ink", hint: 24 },
  { value: "planned", label: "Planned", hue: "sky", hint: 9 },
  { value: "progress", label: "In progress", hue: "amber", hint: 6 },
  { value: "review", label: "In review", hue: "violet", hint: 3 },
  { value: "done", label: "Done", hue: "green", hint: 41 },
  { value: "cancelled", label: "Cancelled", hue: "red", hint: 2 },
];

export default function Demo() {
  const [status, setStatus] = useState("progress");
  return <FoldSelect label="Status" options={statuses} value={status} onChange={setStatus} />;
}
