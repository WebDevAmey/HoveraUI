"use client";

import { SwipeInbox, type InboxMessage } from "./swipe-inbox";

const messages: InboxMessage[] = [
  { id: "a", from: "Ines Moreau", subject: "The proofs are back", preview: "Page 12 still has the old colour, the rest is fine.", time: "09:41", unread: true, color: "#e0603a" },
  { id: "b", from: "Tomas Lind", subject: "Lunch on Friday?", preview: "That place by the canal has a table at one.", time: "08:17", unread: true, color: "#2b62f0" },
  { id: "c", from: "Kite Studio", subject: "Invoice 2041", preview: "Attached is this month's invoice, due on the 30th.", time: "Tue", color: "#2f9e52" },
  { id: "d", from: "Priya Nair", subject: "Notes from the call", preview: "I wrote up the three things we agreed on.", time: "Mon", color: "#8a4fd6" },
];

export default function SwipeInboxDemo() {
  return <SwipeInbox messages={messages} />;
}
