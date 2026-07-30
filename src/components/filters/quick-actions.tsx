"use client";

import { Button } from "@/components/ui/controls";

import { useFilters } from "./filter-context";

/** Small in-page controls that reach into the shared filter state. */

export function IncludeStaleButton() {
  const { filters, update } = useFilters();
  if (filters.includeStale) return null;
  return (
    <Button size="sm" variant="secondary" onClick={() => update({ includeStale: true })}>
      Include stale repositories
    </Button>
  );
}

export function ClearFiltersButton({ label = "Clear all filters" }: { label?: string }) {
  const { reset } = useFilters();
  return (
    <Button size="sm" variant="secondary" onClick={reset}>
      {label}
    </Button>
  );
}

/** Jumps the whole view to a single tool family — used from the tool mix list. */
export function FocusFamilyButton({ family, label }: { family: string; label: string }) {
  const { update } = useFilters();
  return (
    <Button size="sm" variant="ghost" onClick={() => update({ families: [family] as never })}>
      {label}
    </Button>
  );
}
