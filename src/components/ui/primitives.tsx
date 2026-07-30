import type { ReactNode } from "react";

import { cn } from "@/lib/ui";

/** Surfaces, headings, chips, and the small pieces every page reuses. */

export function Card({
  children,
  className,
  as: Component = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Component
      className={cn(
        // `min-w-0` is load-bearing, not cosmetic. As a grid or flex item a card
        // defaults to `min-width: auto`, which refuses to shrink below its
        // content's min-content width — so a nowrap label inside grows the card
        // past the viewport and its `truncate` never engages. Allowing the card
        // to shrink is what lets the truncation inside it do its job.
        "min-w-0 rounded-card border border-line bg-surface card-shadow",
        className,
      )}
    >
      {children}
    </Component>
  );
}

/**
 * Horizontal scroll container for a wide table.
 *
 * `relative` is required, not decorative. `overflow-x: auto` only clips
 * descendants whose containing block is inside the scroller. Our tables contain
 * `sr-only` spans, which are `position: absolute` — with no positioned ancestor
 * they resolve against the initial containing block, escape the scroller, and
 * push the *document* wide: 46px of page-level horizontal overflow at 390px,
 * from spans that are visually hidden. Making the scroller a containing block
 * brings them back under its clip while leaving them in the accessibility tree.
 */
export function TableScroller({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("relative overflow-x-auto", className)}>{children}</div>;
}

export function CardHeader({
  title,
  description,
  actions,
  id,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 border-b border-line px-5 py-4",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 id={id} className="text-[13px] font-semibold tracking-tight text-ink">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-[12px] leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-5">
      {eyebrow ? (
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
          {eyebrow}
        </p>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-ink">
          {title}
        </h1>
        {children}
      </div>
      {lede ? (
        <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-muted">{lede}</p>
      ) : null}
    </header>
  );
}

export function Chip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Dot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ background: color }}
    />
  );
}

/** A short label above a value in a definition-style block. */
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-faint" title={hint}>
        {label}
      </dt>
      <dd className="mt-1 text-[13px] text-ink">{children}</dd>
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-line", className)} />;
}

/**
 * A horizontal magnitude bar. Used instead of pie charts wherever the reader
 * needs to compare categories — length is easier to compare than angle.
 */
export function MeterBar({
  value,
  max,
  color = "var(--accent)",
  className,
}: {
  value: number;
  max: number;
  color?: string;
  className?: string;
}) {
  const pct = max <= 0 ? 0 : Math.min(100, (value / max) * 100);
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-sunken", className)}
      aria-hidden="true"
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div
        aria-hidden="true"
        className="mb-3 flex size-10 items-center justify-center rounded-full border border-line bg-sunken text-faint"
      >
        <svg viewBox="0 0 20 20" fill="none" className="size-5">
          <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
          <path d="m13.5 13.5 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

/** Inline note used for caveats that must travel with a number. */
export function Caveat({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[11.5px] leading-relaxed text-faint", className)}>{children}</p>
  );
}

export function TrendArrow({ delta }: { delta: number }) {
  if (Math.abs(delta) < 0.001) {
    return (
      <span className="text-faint" aria-label="unchanged">
        →
      </span>
    );
  }
  const rising = delta > 0;
  return (
    <span
      className={rising ? "text-positive" : "text-critical"}
      aria-label={rising ? "increasing" : "decreasing"}
    >
      {rising ? "↑" : "↓"}
    </span>
  );
}
