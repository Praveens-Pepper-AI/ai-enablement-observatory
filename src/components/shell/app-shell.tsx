"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { AskBar } from "@/components/ask/ask-bar";
import { AskProvider } from "@/components/ask/ask-context";
import { AskSheet, AskSidecar } from "@/components/ask/ask-surface";
import { formatDate } from "@/lib/dates";
import { cn, formatInteger } from "@/lib/ui";

const NAV = [
  {
    href: "/",
    label: "Overview",
    description: "Where adoption stands right now",
    icon: (
      <>
        <rect x="2.5" y="2.5" width="5" height="7" rx="1" />
        <rect x="9.5" y="2.5" width="5" height="4" rx="1" />
        <rect x="2.5" y="11.5" width="5" height="4" rx="1" />
        <rect x="9.5" y="8.5" width="5" height="7" rx="1" />
      </>
    ),
  },
  {
    href: "/trends",
    label: "Adoption trends",
    description: "How it has moved over twelve months",
    icon: (
      <>
        <path d="M2.5 13.5 6.5 8.5l3 3 5-7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11.5 4.5h3v3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    href: "/repositories",
    label: "Repositories",
    description: "Every repository and its evidence",
    icon: (
      <>
        <rect x="2.5" y="3" width="13" height="4" rx="1" />
        <rect x="2.5" y="11" width="13" height="4" rx="1" />
      </>
    ),
  },
  {
    href: "/catalog",
    label: "Catalogue & method",
    description: "What we detect, and what it means",
    icon: (
      <>
        <path d="M4 2.5h6l4 4v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z" fill="none" />
        <path d="M9.5 2.5v4.5H14" fill="none" strokeLinejoin="round" />
      </>
    ),
  },
] as const;

export function AppShell({
  children,
  meta,
}: {
  children: ReactNode;
  meta: {
    enterpriseName: string;
    latestScanDate: string;
    repositoryCount: number;
    catalogVersion: string;
  };
}) {
  return (
    <AskProvider>
      <div className="flex min-h-screen">
        <Sidebar meta={meta} />
        {/*
          The content column and the Ask sidecar are flex siblings, so opening
          the panel narrows the page instead of covering it. That is what makes
          the surface non-modal in the way that assistant sidecar is: no
          scrim, and every control on the dashboard stays clickable while a
          question is being composed beside it.
        */}
        <div className="flex min-w-0 flex-1">
          <div className="min-w-0 flex-1">{children}</div>
          <AskSidecar meta={meta} />
        </div>
      </div>

      <AskBar />
      <AskSheet meta={meta} />
    </AskProvider>
  );
}

function Sidebar({ meta }: { meta: Parameters<typeof AppShell>[0]["meta"] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-line bg-surface lg:flex"
    >
      <div className="border-b border-line px-4 py-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex size-6 items-center justify-center rounded-md bg-accent text-[11px] font-bold text-white"
          >
            AI
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight text-ink">
              AI Enablement
            </p>
            <p className="truncate text-[11px] leading-tight text-faint">Observatory</p>
          </div>
        </div>
        <p className="mt-3 truncate text-[11.5px] text-muted">{meta.enterpriseName}</p>
      </div>

      <ul className="flex-1 space-y-0.5 p-2">
        {NAV.map((item) => {
          const active = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={item.description}
                className={cn(
                  "flex items-start gap-2.5 rounded-md px-2.5 py-2 transition-colors",
                  active
                    ? "bg-accent-soft text-ink"
                    : "text-muted hover:bg-sunken hover:text-ink",
                )}
              >
                <svg
                  viewBox="0 0 18 18"
                  aria-hidden="true"
                  className={cn("mt-0.5 size-4 shrink-0", active ? "text-accent" : "text-faint")}
                  stroke="currentColor"
                  strokeWidth="1.4"
                  fill={
                    item.href === "/trends" || item.href === "/catalog" ? "none" : "currentColor"
                  }
                  fillOpacity={active ? 0.18 : 0.12}
                >
                  {item.icon}
                </svg>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-medium leading-tight">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-faint">
                    {item.description}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="space-y-2 border-t border-line px-4 py-3">
        <div className="rounded-md border border-caution/40 bg-caution-soft px-2.5 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
            Synthetic data
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Every figure is generated for demonstration. No GitLab instance is connected.
          </p>
        </div>
        <dl className="space-y-1 text-[11px] text-faint">
          <div className="flex justify-between gap-2">
            <dt>Latest sweep</dt>
            <dd className="numeric text-muted">{formatDate(meta.latestScanDate)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Repositories</dt>
            <dd className="numeric text-muted">{formatInteger(meta.repositoryCount)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Catalogue</dt>
            <dd className="numeric text-muted">v{meta.catalogVersion}</dd>
          </div>
        </dl>
      </div>
    </nav>
  );
}

/**
 * Compact navigation for viewports too narrow for the sidebar.
 *
 * The strip is wider than a phone viewport, so it starts at `scrollLeft: 0` —
 * which on a direct load of the last item (`/catalog`) left the current
 * destination clipped off the right edge, with nothing indicating the nav
 * scrolled at all. Bringing the active item into view on mount fixes both: you
 * can see where you are, and seeing a partially-scrolled strip is what tells
 * you the rest is reachable.
 */
export function MobileNav() {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    // `block: "nearest"` so bringing it into horizontal view never scrolls the
    // page vertically underneath the reader.
    activeRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname]);

  return (
    <nav
      aria-label="Primary"
      className="flex items-center gap-1 overflow-x-auto border-b border-line bg-surface px-4 py-2 lg:hidden"
    >
      {NAV.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            ref={active ? activeRef : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors",
              active ? "bg-accent-soft text-ink" : "text-muted hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
