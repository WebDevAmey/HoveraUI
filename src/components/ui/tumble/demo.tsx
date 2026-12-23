"use client";

import { Tumble, type TumbleQuestion } from "./tumble";

const columns = [
  { id: "who", label: "Full name", samples: ["Ines Moreau", "Tomas Lind", "Priya Nair", "Omar Haddad"] },
  { id: "mail", label: "E-mail", samples: ["ines@arbor.co", "tomas@lind.se", "priya@kite.in", "omar@souk.ma"] },
  { id: "tel", label: "Mobile", samples: ["06 12 40 88 31", "070 555 01 42", "98200 41177", "0661 20 94 13"] },
  { id: "town", label: "Town", samples: ["Lyon", "Malmö", "Pune", "Rabat"] },
  { id: "org", label: "Company", samples: ["Arbor", "Lind & Co", "Kite", "Souk"] },
  { id: "since", label: "Joined", samples: ["03/12/2025", "11/02/2026", "07/08/2024", "01/10/2025"] },
];

const fields = [
  { id: "name", label: "Name", required: true, aliases: ["Full name"] },
  { id: "email", label: "Email", required: true },
  { id: "phone", label: "Phone", aliases: ["Mobile"] },
  { id: "city", label: "City", aliases: ["Town"] },
  { id: "company", label: "Company" },
  { id: "since", label: "Since", aliases: ["Joined"] },
];

const questions: TumbleQuestion[] = [
  { id: "dates", column: "since", title: "Which day is this?", value: "03/12/2025", left: { id: "dmy", label: "3 December", example: "Day first" }, right: { id: "mdy", label: "March 12", example: "Month first" } },
  { id: "twice", column: "mail", title: "This address is in the file twice", value: "ines@arbor.co", left: { id: "both", label: "Keep both" }, right: { id: "new", label: "Keep the newest" } },
  { id: "code", column: "tel", title: "Nine numbers have no country code", value: "06 12 40 88 31", left: { id: "leave", label: "Leave them" }, right: { id: "add", label: "Add France", example: "+33 6 12" } },
];

export default function TumbleDemo() {
  return <Tumble columns={columns} fields={fields} questions={questions} total={248} noun="contacts" />;
}
