"use client";

import { PricingTable, type PricingPlan } from "./pricing-table";

const plans: PricingPlan[] = [
  {
    id: "hobby",
    name: "Hobby",
    description: "For side projects and trying things out.",
    price: { monthly: 0, yearly: 0 },
    cta: "Start free",
    features: ["1 project", "Community support", "7-day history"],
  },
  {
    id: "pro",
    name: "Pro",
    badge: "Popular",
    featured: true,
    description: "For people shipping every week.",
    price: { monthly: 24, yearly: 19 },
    cta: "Go Pro",
    features: ["Unlimited projects", "Priority support", "90-day history", "Custom domains"],
  },
  {
    id: "team",
    name: "Team",
    description: "For teams that review together.",
    price: { monthly: 89, yearly: 71 },
    cta: "Choose Team",
    features: ["Everything in Pro", "Shared workspaces", "SSO and audit log"],
  },
];

export default function PricingTableDemo() {
  return (
    <div style={{ width: "100%", maxWidth: 720, padding: "8px 4px" }}>
      <PricingTable plans={plans} />
    </div>
  );
}
