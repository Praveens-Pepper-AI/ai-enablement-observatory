import type { ReactNode } from "react";

import { cn } from "@/lib/ui";
import { InfoHint } from "./tooltip";

/**
 * The headline number component.
 *
 * `denominator` is not optional by accident — every rate in this product shows
 * what it was divided by, on the same line, at the same weight. That is the
 * difference between a measurement and a talking point.
 */
export function StatTile({
  label,
  value,
  denominator,
  trend,
  hint,
  emphasis = false,
  className,
}: {
  label: string;
  value: ReactNode;
  denominator?: ReactNode;
  trend?: ReactNode;
  hint?: ReactNode;
  emphasis?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        // See the note on Card: a grid item must be allowed to shrink below its
        // content minimum, or long denominator text widens the whole row.
        "flex min-w-0 flex-col rounded-card border bg-surface p-4 card-shadow",
        emphasis ? "border-accent-line" : "border-line",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-faint">
          {label}
        </p>
        {hint ? <InfoHint label={`About ${label}`}>{hint}</InfoHint> : null}
      </div>

      {/* The value sits a fixed distance below the label so a row of tiles reads
          as one line of numbers, whether or not each one carries a trend note. */}
      <p
        className={cn(
          "numeric mt-4 font-semibold leading-none tracking-tight text-ink",
          emphasis ? "text-[34px]" : "text-[28px]",
        )}
      >
        {value}
      </p>
      {denominator ? (
        <p className="numeric mt-2 text-[12px] leading-snug text-muted">{denominator}</p>
      ) : null}
      {trend ? (
        <div className="mt-auto pt-3 text-[12px] leading-snug text-muted">{trend}</div>
      ) : null}
    </div>
  );
}

/** A compact row of label/value used inside cards and the evidence drawer. */
export function StatRow({
  label,
  value,
  tone = "default",
}: {
  label: ReactNode;
  value: ReactNode;
  tone?: "default" | "muted" | "critical";
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-[12.5px] text-muted">{label}</span>
      <span
        className={cn(
          "numeric text-[12.5px] font-medium",
          tone === "critical" ? "text-critical" : tone === "muted" ? "text-faint" : "text-ink",
        )}
      >
        {value}
      </span>
    </div>
  );
}
