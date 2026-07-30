"use client";

import {
  forwardRef,
  useMemo,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";

import type { FacetOption } from "@/lib/facets";
import { cn } from "@/lib/ui";
import { Button, Checkbox, Popover } from "@/components/ui/controls";

/**
 * The filter-bar trigger button, showing how many values are selected.
 *
 * Must forward its ref and spread the props it is given: Radix's `asChild`
 * trigger hands the click handler, the ref and the ARIA state down to whatever
 * element it wraps. A component that quietly drops them renders a button that
 * looks right and does nothing.
 */
export const FacetTrigger = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<"button"> & { label: string; selectedCount: number }
>(function FacetTrigger({ label, selectedCount, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium transition-colors",
        selectedCount > 0
          ? "border-accent-line bg-accent-soft text-ink"
          : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
        className,
      )}
    >
      {label}
      {selectedCount > 0 ? (
        <span className="numeric rounded-full bg-accent px-1.5 text-[10px] font-semibold leading-4 text-white">
          {selectedCount}
        </span>
      ) : null}
      <svg viewBox="0 0 12 12" aria-hidden="true" className="size-2.5 opacity-60">
        <path
          d="M2 4.5 6 8.5 10 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
});

/**
 * A searchable multi-select facet.
 *
 * Long lists (groups, languages) get a filter box; short ones do not, because a
 * search field above five checkboxes is noise.
 */
export function FacetPopover({
  label,
  options,
  selected,
  onToggle,
  onClear,
  searchable,
  swatchFor,
  descriptionFor,
  footnote,
  width = "w-72",
}: {
  label: string;
  options: FacetOption[];
  selected: string[];
  onToggle: (value: string) => void;
  onClear: () => void;
  searchable?: boolean;
  swatchFor?: (value: string) => string | undefined;
  descriptionFor?: (value: string) => string | undefined;
  footnote?: ReactNode;
  width?: string;
}) {
  const [query, setQuery] = useState("");
  const useSearch = searchable ?? options.length > 12;

  const visible = useMemo(() => {
    if (!useSearch || query.trim().length === 0) return options;
    const needle = query.trim().toLowerCase();
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(needle) ||
        option.sublabel?.toLowerCase().includes(needle),
    );
  }, [options, query, useSearch]);

  return (
    <Popover
      className={width}
      trigger={<FacetTrigger label={label} selectedCount={selected.length} />}
    >
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
          {label}
        </p>
        {selected.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={onClear} className="h-5 px-1">
            Clear
          </Button>
        ) : null}
      </div>

      {useSearch ? (
        <div className="px-1 pb-1">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${label.toLowerCase()}…`}
            aria-label={`Search ${label}`}
            className="h-7 w-full rounded-md border border-line bg-surface px-2 text-[12px] text-ink placeholder:text-faint"
          />
        </div>
      ) : null}

      <div className="max-h-72 overflow-y-auto overscroll-contain">
        {visible.length === 0 ? (
          <p className="px-2 py-6 text-center text-[12px] text-faint">No matches.</p>
        ) : (
          visible.map((option) => (
            <div key={option.value} style={{ paddingLeft: `${(option.depth ?? 0) * 12}px` }}>
              <Checkbox
                checked={selected.includes(option.value)}
                onChange={() => onToggle(option.value)}
                label={option.label}
                count={option.count > 0 ? option.count : undefined}
                swatch={swatchFor?.(option.value)}
                description={descriptionFor?.(option.value) ?? option.sublabel}
              />
            </div>
          ))
        )}
      </div>

      {footnote ? (
        <p className="border-t border-line px-2 py-1.5 text-[11px] leading-relaxed text-faint">
          {footnote}
        </p>
      ) : null}
    </Popover>
  );
}
