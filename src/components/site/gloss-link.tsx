import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "@/components/ui/gloss-button/gloss-button.module.css";

type GlossLinkProps = ComponentProps<typeof Link> & {
  tone?: "blue" | "ink" | "neutral";
  size?: "sm" | "md" | "lg";
  shape?: "rounded" | "pill";
  icon?: ReactNode;
};

/** The gloss button's glaze on a Next link, for site calls to action that navigate. */
export function GlossLink({
  tone = "blue",
  size = "md",
  shape = "pill",
  icon,
  className,
  children,
  ...props
}: GlossLinkProps) {
  return (
    <Link
      data-tone={tone}
      data-size={size}
      data-shape={shape}
      className={cn(styles.button, className)}
      {...props}
    >
      {icon ? (
        <span className={styles.icon} aria-hidden>
          {icon}
        </span>
      ) : null}
      <span className={styles.label}>{children}</span>
    </Link>
  );
}
