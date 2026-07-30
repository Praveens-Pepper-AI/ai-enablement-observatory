"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useCallback, type ReactNode } from "react";

import { useFilters } from "@/components/filters/filter-context";
import { Button } from "@/components/ui/controls";
import type { SortKey } from "@/lib/filters";
import { cn, formatInteger } from "@/lib/ui";

/** Column header that toggles sort direction. */
export function SortHeader({
  sortKey,
  children,
  align = "left",
  className,
}: {
  sortKey: SortKey;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const { filters, update } = useFilters();
  const activeSort = filters.sort === sortKey;
  const direction = activeSort ? filters.direction : "asc";

  return (
    <th scope="col" className={cn("px-3 py-2 font-medium", className)} aria-sort={activeSort ? (direction === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() =>
          update({
            sort: sortKey,
            direction: activeSort && filters.direction === "asc" ? "desc" : "asc",
          })
        }
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap transition-colors hover:text-ink",
          align === "right" && "flex-row-reverse",
          activeSort ? "text-ink" : "text-muted",
        )}
      >
        {children}
        <span aria-hidden="true" className={cn("text-[9px]", activeSort ? "opacity-100" : "opacity-30")}>
          {activeSort && direction === "desc" ? "▼" : "▲"}
        </span>
      </button>
    </th>
  );
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
}) {
  const { update } = useFilters();
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
      <p className="numeric text-[12px] text-muted">
        {formatInteger(first)}–{formatInteger(last)} of {formatInteger(total)} repositories
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          disabled={page <= 1}
          onClick={() => update({ page: page - 1 })}
          ariaLabel="Previous page"
        >
          Previous
        </Button>
        <span className="numeric px-1 text-[12px] text-muted">
          Page {page} of {Math.max(1, pageCount)}
        </span>
        <Button
          size="sm"
          disabled={page >= pageCount}
          onClick={() => update({ page: page + 1 })}
          ariaLabel="Next page"
        >
          Next
        </Button>
      </div>
    </div>
  );
}

/** Opens the evidence drawer by adding `repo` to the URL, keeping filters intact. */
export function useRepositorySelection(): {
  select: (repositoryId: string) => void;
  clear: () => void;
} {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const select = useCallback(
    (repositoryId: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("repo", repositoryId);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const clear = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("repo");
    const query = params.toString();
    router.replace(query.length > 0 ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return { select, clear };
}

/**
 * Table row that opens the evidence drawer when clicked.
 *
 * The row itself stays a plain `<tr>`. Giving it `role="button"` would be
 * convenient but it erases the table semantics — a screen-reader user loses the
 * column headers and every cell value, and gains twenty-five identically named
 * buttons. The accessible control is {@link RowOpenButton} in the first cell;
 * the row-wide click handler is a mouse affordance layered on top.
 */
export function SelectableRow({
  repositoryId,
  selected,
  children,
}: {
  repositoryId: string;
  selected: boolean;
  children: ReactNode;
}) {
  const { select } = useRepositorySelection();

  return (
    <tr
      onClick={() => select(repositoryId)}
      className={cn(
        "cursor-pointer border-b border-line transition-colors last:border-b-0",
        selected ? "bg-accent-soft" : "hover:bg-sunken",
      )}
    >
      {children}
    </tr>
  );
}

/** The keyboard-reachable, uniquely named control that opens the drawer. */
export function RowOpenButton({
  repositoryId,
  name,
  path,
  selected,
}: {
  repositoryId: string;
  name: string;
  path: string;
  selected: boolean;
}) {
  const { select } = useRepositorySelection();

  return (
    <button
      type="button"
      data-repo-trigger={repositoryId}
      onClick={(event) => {
        event.stopPropagation();
        select(repositoryId);
      }}
      aria-expanded={selected}
      aria-label={`Open evidence for ${path}`}
      className="block w-full text-left"
    >
      <span className="block truncate font-medium text-ink">{name}</span>
      <span className="block truncate font-mono text-[11px] text-faint">{path}</span>
    </button>
  );
}
