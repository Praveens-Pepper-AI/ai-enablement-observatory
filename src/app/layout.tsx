import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import { FilterBar } from "@/components/filters/filter-bar";
import { FilterProvider, PendingRegion } from "@/components/filters/filter-context";
import { AppShell, MobileNav } from "@/components/shell/app-shell";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/primitives";
import { getDataset } from "@/lib/dataset";
import { buildFacetOptions } from "@/lib/facets";
import { ENTERPRISE_NAME } from "@/lib/taxonomy";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AI Enablement Observatory",
    template: "%s · AI Enablement Observatory",
  },
  description:
    "Repository-visible AI enablement across the GitLab estate: what is configured, where, and how it is changing.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const dataset = getDataset();
  const facetOptions = buildFacetOptions(dataset);

  return (
    <html lang="en-GB">
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:border focus:border-line focus:bg-surface focus:px-3 focus:py-2 focus:text-[13px] focus:text-ink"
        >
          Skip to content
        </a>

        <TooltipProvider>
          <Suspense fallback={<BootSkeleton />}>
            <FilterProvider>
              <AppShell
                meta={{
                  enterpriseName: ENTERPRISE_NAME,
                  latestScanDate: dataset.scanRuns.at(-1)?.startedAt ?? dataset.generatedAt,
                  repositoryCount: dataset.repositories.length,
                  catalogVersion: dataset.catalogVersion,
                }}
              >
                <MobileNav />
                <FilterBar options={facetOptions} />
                {/*
                  `tabIndex={-1}` is what makes the skip link work. Without it
                  the fragment jump scrolls the region into view but leaves
                  focus on BODY, so the next Tab returns to the top of the page
                  and the link achieves nothing for a keyboard user.
                  `outline-none` keeps a mouse click inside the page from
                  drawing a ring around the entire main region; the visible cue
                  is the skip link itself, and screen readers announce the
                  landmark on arrival.
                */}
                {/*
                  `pb-28` reserves the floating Ask bar's lane. The bar is fixed
                  to the viewport, so without it the last row of every page sits
                  underneath the bar — content occluded by chrome, which is the
                  standard failure of a resident surface.
                */}
                <main
                  id="main"
                  tabIndex={-1}
                  className="mx-auto max-w-[1600px] px-6 pb-28 pt-6 outline-none focus:outline-none"
                >
                  <PendingRegion>{children}</PendingRegion>
                </main>
              </AppShell>
            </FilterProvider>
          </Suspense>
        </TooltipProvider>
      </body>
    </html>
  );
}

function BootSkeleton() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-[232px] shrink-0 border-r border-line bg-surface lg:block" />
      <div className="flex-1 space-y-4 p-6">
        <Skeleton className="h-9 w-full" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-card" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-card" />
      </div>
    </div>
  );
}
