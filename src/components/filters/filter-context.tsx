"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useTransition,
  type ReactNode,
} from "react";

import { parseFilters, serializeFilters, type FilterState } from "@/lib/filters";

/**
 * Filter state lives in the URL, not in React state.
 *
 * Every view is therefore a link: an executive can send "Payments Platform,
 * Claude Code, embedded only, including stale" to someone else and they will see
 * exactly the same numbers. The back button works for free.
 */

interface FilterContextValue {
  filters: FilterState;
  /** Merge a partial change and navigate. Resets pagination unless page is set. */
  update: (patch: Partial<FilterState>) => void;
  /** Toggle one value inside a multi-select facet. */
  toggle: (key: keyof FilterState, value: string) => void;
  reset: () => void;
  /** True while the server is re-rendering for a filter change. */
  isPending: boolean;
}

const FilterContext = createContext<FilterContextValue | null>(null);

export function FilterProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const filters = useMemo(
    () => parseFilters(Object.fromEntries(searchParams.entries())),
    [searchParams],
  );

  const navigate = useCallback(
    (next: FilterState) => {
      const query = serializeFilters(next).toString();
      startTransition(() => {
        router.replace(query.length > 0 ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    },
    [pathname, router],
  );

  const update = useCallback(
    (patch: Partial<FilterState>) => {
      navigate({ ...filters, page: 1, ...patch });
    },
    [filters, navigate],
  );

  const toggle = useCallback(
    (key: keyof FilterState, value: string) => {
      const current = filters[key];
      if (!Array.isArray(current)) return;
      const list = current as string[];
      const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
      navigate({ ...filters, page: 1, [key]: next } as FilterState);
    },
    [filters, navigate],
  );

  const reset = useCallback(() => {
    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  }, [pathname, router]);

  const value = useMemo(
    () => ({ filters, update, toggle, reset, isPending }),
    [filters, update, toggle, reset, isPending],
  );

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters(): FilterContextValue {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error("useFilters must be used inside a FilterProvider");
  }
  return context;
}

/** Dims page content while a filter navigation is in flight. */
export function PendingRegion({ children }: { children: ReactNode }) {
  const { isPending } = useFilters();
  return (
    <div data-pending={isPending} aria-busy={isPending}>
      {children}
    </div>
  );
}
