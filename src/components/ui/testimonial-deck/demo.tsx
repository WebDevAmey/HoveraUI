"use client";

import { TestimonialDeck, type Testimonial } from "./testimonial-deck";

const items: Testimonial[] = [
  { id: "1", quote: "We swapped three tools for this in a week. The team stopped asking where things live.", name: "Maya Chen", role: "Head of Ops, Fieldnote", rating: 5 },
  { id: "2", quote: "The first product I've used where the details feel like someone cared about my afternoon.", name: "Leo Brandt", role: "Designer, Northwind", rating: 5 },
  { id: "3", quote: "Setup took ten minutes. Our weekly report now writes itself before I've had coffee.", name: "Ana Ruiz", role: "Founder, Pantry", rating: 4 },
  { id: "4", quote: "Support answered in four minutes on a Sunday. That alone sold the whole company on it.", name: "Sam Okafor", role: "CTO, Loop Labs", rating: 5 },
  { id: "5", quote: "It's fast in a way you feel in your hands. Everything else now seems to lag.", name: "Iris Novak", role: "Engineer, Quill", rating: 5 },
];

export default function TestimonialDeckDemo() {
  return <TestimonialDeck items={items} />;
}
