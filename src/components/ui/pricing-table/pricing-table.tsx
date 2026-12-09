"use client";

import { useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import { cn } from "@/lib/cn";
import styles from "./pricing-table.module.css";

export type Billing = "monthly" | "yearly";

export type PricingPlan = {
  id: string;
  name: string;
  description?: ReactNode;
  /** Price per month for each billing period, in whole units. */
  price: { monthly: number; yearly: number };
  features: string[];
  cta?: string;
  /** Lifts the plan out of the row with a dark glaze. */
  featured?: boolean;
  /** A small tag next to the name, such as "Popular". */
  badge?: string;
};

export type PricingTableProps = Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> & {
  plans: PricingPlan[];
  billing?: Billing;
  defaultBilling?: Billing;
  onBillingChange?: (billing: Billing) => void;
  /** Called when a plan's button is pressed. The plan is then marked as chosen. */
  onSelect?: (plan: PricingPlan, billing: Billing) => void;
  /** Id of the chosen plan, when you control it. */
  selected?: string | null;
  currency?: string;
  /** The tag on the yearly option, such as "Save 20%". */
  saveLabel?: string;
};

const glide: Transition = { type: "spring", stiffness: 480, damping: 38, mass: 0.7 };
const ease = [0.23, 1, 0.32, 1] as const;

/**
 * Pricing cards with a billing switch: the thumb glides, the saving tag pops, prices roll digit by
 * digit like an odometer, the old monthly price is struck through, and the chosen plan wears a ring
 * that glides from card to card.
 */
export function PricingTable({
  plans,
  billing: billingProp,
  defaultBilling = "monthly",
  onBillingChange,
  onSelect,
  selected: selectedProp,
  currency = "$",
  saveLabel = "Save 20%",
  className,
  ...props
}: PricingTableProps) {
  const id = useId();
  const [ownBilling, setOwnBilling] = useState<Billing>(defaultBilling);
  const billing = billingProp ?? ownBilling;
  const [ownSelected, setOwnSelected] = useState<string | null>(null);
  const selected = selectedProp !== undefined ? selectedProp : ownSelected;
  const [pressed, setPressed] = useState<string | null>(null);

  const setBilling = (next: Billing) => {
    if (next === billing) return;
    setOwnBilling(next);
    onBillingChange?.(next);
  };

  const yearly = billing === "yearly";
  const width = Math.max(...plans.flatMap((p) => [String(p.price.monthly).length, String(p.price.yearly).length]));

  return (
    <MotionConfig reducedMotion="user">
      <div className={cn(styles.root, className)} data-billing={billing} {...props}>
        <div className={styles.switchRow}>
          <div className={styles.switch} role="radiogroup" aria-label="Billing period">
            {(["monthly", "yearly"] as const).map((option) => {
              const on = billing === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  className={styles.option}
                  data-on={on || undefined}
                  onClick={() => setBilling(option)}
                  onKeyDown={(event) => {
                    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                      event.preventDefault();
                      const next = option === "monthly" ? "yearly" : "monthly";
                      setBilling(next);
                      (event.currentTarget.parentElement?.querySelector(`[data-option="${next}"]`) as HTMLElement | null)?.focus();
                    }
                  }}
                  data-option={option}
                >
                  {on ? <motion.span layoutId={`${id}-thumb`} className={styles.thumb} transition={glide} aria-hidden /> : null}
                  <span className={styles.optionLabel}>{option === "monthly" ? "Monthly" : "Yearly"}</span>
                </button>
              );
            })}
          </div>
          <motion.span
            className={styles.save}
            initial={false}
            animate={yearly ? { scale: 1, rotate: -3, opacity: 1 } : { scale: 0.94, rotate: 0, opacity: 0.6 }}
            transition={yearly ? { type: "spring", stiffness: 520, damping: 14, mass: 0.6 } : { duration: 0.2, ease }}
            data-on={yearly || undefined}
          >
            {saveLabel}
          </motion.span>
        </div>

        <ul className={styles.plans} style={{ "--count": plans.length } as CSSProperties}>
          {plans.map((plan, index) => {
            const amount = plan.price[billing];
            const isSelected = selected === plan.id;
            const discounted = yearly && plan.price.yearly < plan.price.monthly;
            return (
              <li key={plan.id} className={styles.plan} data-featured={plan.featured || undefined} data-selected={isSelected || undefined}>
                {isSelected ? (
                  <motion.span layoutId={`${id}-ring`} className={styles.ring} transition={glide} aria-hidden />
                ) : null}
                <div className={styles.head}>
                  <h3 className={styles.name}>{plan.name}</h3>
                  {plan.badge ? <span className={styles.badge}>{plan.badge}</span> : null}
                </div>
                {plan.description ? <p className={styles.description}>{plan.description}</p> : null}

                <div className={styles.priceRow}>
                  <span className={styles.price} aria-hidden>
                    <span className={styles.currency}>{currency}</span>
                    <Odometer value={amount} width={width} delayBase={index * 40} />
                  </span>
                  <span className={styles.period} aria-hidden>
                    /mo
                  </span>
                  <span className={styles.srOnly}>
                    {currency}
                    {amount} per month, billed {billing}
                  </span>
                  <span className={styles.was} data-on={discounted || undefined} aria-hidden>
                    {currency}
                    {plan.price.monthly}
                  </span>
                </div>

                <div className={styles.billedSlot} aria-hidden>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={billing}
                      className={styles.billed}
                      initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                      transition={{ duration: 0.26, ease }}
                    >
                      {amount === 0
                        ? "Free forever"
                        : yearly
                          ? `${currency}${amount * 12} billed yearly`
                          : "Billed monthly, cancel anytime"}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <motion.button
                  type="button"
                  className={styles.cta}
                  data-pressed={pressed === plan.id || undefined}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.14, ease }}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setOwnSelected(plan.id);
                    setPressed(plan.id);
                    window.setTimeout(() => setPressed((p) => (p === plan.id ? null : p)), 600);
                    onSelect?.(plan, billing);
                  }}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={isSelected ? "on" : "off"}
                      className={styles.ctaLabel}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease }}
                    >
                      {isSelected ? (
                        <>
                          <svg className={styles.ctaCheck} viewBox="0 0 14 14" aria-hidden>
                            <path d="M3 7.4 5.8 10 11 4.2" pathLength={1} />
                          </svg>
                          Current plan
                        </>
                      ) : (
                        <>
                          {plan.cta ?? "Choose plan"}
                          <svg className={styles.ctaArrow} viewBox="0 0 12 12" aria-hidden>
                            <path d="M2.5 6h6.5M6.5 3.25 9.25 6 6.5 8.75" />
                          </svg>
                        </>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </motion.button>

                <ul className={styles.features}>
                  {plan.features.map((feature, i) => (
                    <li key={feature} className={styles.feature} style={{ "--i": i } as CSSProperties}>
                      <svg className={styles.check} viewBox="0 0 14 14" aria-hidden>
                        <circle cx="7" cy="7" r="6" />
                        <path d="M4.2 7.2 6.1 9 9.8 5.2" pathLength={1} />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </div>
    </MotionConfig>
  );
}

/** Digits on vertical strips that roll to their new value, the leftmost first. */
function Odometer({ value, width, delayBase }: { value: number; width: number; delayBase: number }) {
  const text = String(Math.max(0, Math.round(value)));
  const digits = text.padStart(width, " ").split("");
  return (
    <span className={styles.odometer}>
      {digits.map((char, i) => {
        const blank = char === " ";
        const digit = blank ? 0 : Number(char);
        return (
          <span
            key={i}
            className={styles.column}
            data-blank={blank || undefined}
            style={{ "--d": digit, "--delay": `${delayBase + i * 45}ms` } as CSSProperties}
          >
            <span className={styles.strip}>
              {"0123456789".split("").map((n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}
