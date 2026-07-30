import type { ReactNode } from "react";

import { MeterBar } from "@/components/ui/primitives";
import { cn, formatInteger, formatPercent } from "@/lib/ui";

export interface BarListItem {
  key: string;
  label: string;
  sublabel?: string;
  value: number;
  /** Optional denominator — when present the row shows a rate. */
  total?: number;
  color?: string;
  note?: ReactNode;
}

/**
 * A ranked list of categories with a magnitude bar.
 *
 * Deliberately used instead of pie or donut charts: readers compare lengths
 * accurately and angles poorly, and a list can carry the denominator on the
 * same row as the rate.
 */
export function BarList({
  items,
  max,
  mode = "count",
  emptyMessage = "Nothing in scope.",
  className,
}: {
  items: BarListItem[];
  max?: number;
  mode?: "count" | "rate";
  emptyMessage?: string;
  className?: string;
}) {
  if (items.length === 0) {
    return <p className="px-5 py-8 text-center text-[12.5px] text-faint">{emptyMessage}</p>;
  }

  const scale =
    max ??
    (mode === "rate"
      ? 1
      : Math.max(...items.map((item) => item.value), 1));

  return (
    <ul className={cn("divide-y divide-line", className)}>
      {items.map((item) => {
        const rate = item.total && item.total > 0 ? item.value / item.total : null;
        return (
          <li key={item.key} className="px-5 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[12.5px] font-medium text-ink">
                {item.label}
                {item.sublabel ? (
                  <span className="ml-1.5 text-[11px] font-normal text-faint">
                    {item.sublabel}
                  </span>
                ) : null}
              </span>
              <span className="numeric shrink-0 text-[12.5px] text-ink">
                {mode === "rate" && rate !== null ? (
                  <>
                    {formatPercent(rate, 0)}
                    <span className="ml-1.5 text-[11px] text-faint">
                      {formatInteger(item.value)} / {formatInteger(item.total ?? 0)}
                    </span>
                  </>
                ) : (
                  <>
                    {formatInteger(item.value)}
                    {item.total !== undefined ? (
                      <span className="ml-1.5 text-[11px] text-faint">
                        of {formatInteger(item.total)}
                      </span>
                    ) : null}
                  </>
                )}
              </span>
            </div>
            <MeterBar
              className="mt-1.5"
              value={mode === "rate" && rate !== null ? rate : item.value}
              max={scale}
              color={item.color}
            />
            {item.note ? (
              <p className="mt-1 text-[11px] leading-snug text-faint">{item.note}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A single stacked bar showing how a population splits across ordered buckets.
 * Used for the adoption-stage distribution, where the order carries meaning.
 */
export function StackedBar({
  segments,
  total,
  className,
}: {
  segments: Array<{ key: string; label: string; value: number; color: string }>;
  total: number;
  className?: string;
}) {
  const visible = segments.filter((segment) => segment.value > 0);

  return (
    <div className={className}>
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-sunken"
        role="img"
        aria-label={visible
          .map(
            (segment) =>
              `${segment.label}: ${segment.value} of ${total} (${formatPercent(
                total === 0 ? 0 : segment.value / total,
                0,
              )})`,
          )
          .join("; ")}
      >
        {visible.map((segment) => (
          <div
            key={segment.key}
            title={`${segment.label}: ${formatInteger(segment.value)}`}
            style={{
              width: `${total === 0 ? 0 : (segment.value / total) * 100}%`,
              background: segment.color,
            }}
          />
        ))}
      </div>
      {/* Flow rather than a grid: on a wide card a five-column grid strands each
          label a long way from its own number. */}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ background: segment.color }}
            />
            <span className="text-[11.5px] text-muted">{segment.label}</span>
            <span className="numeric text-[11.5px] font-medium text-ink">
              {formatInteger(segment.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
