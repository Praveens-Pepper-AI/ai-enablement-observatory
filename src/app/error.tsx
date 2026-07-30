"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/controls";
import { Card } from "@/components/ui/primitives";

/**
 * Route-level error boundary.
 *
 * An analytics tool that fails should say what it could not do and what is
 * still trustworthy, rather than showing a blank page that leaves the reader
 * unsure whether the number they saw a moment ago was real.
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // In a real deployment this is where the error goes to the observability
    // pipeline, tagged with the active filter state.
    console.error("Dashboard render failed", error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-2xl">
      <div className="px-6 py-8">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-critical">
          Something failed to render
        </p>
        <h1 className="text-[18px] font-semibold tracking-tight text-ink">
          This view could not be built
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          The dashboard hit an error while computing this page. No figure on screen should be
          treated as complete until it renders cleanly. The most common cause is a filter
          combination in the URL that no longer resolves — clearing the filters usually fixes it.
        </p>

        {error.digest ? (
          <p className="mt-3 font-mono text-[11.5px] text-faint">Digest: {error.digest}</p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="primary" onClick={reset}>
            Try again
          </Button>
          <Button onClick={() => window.location.assign("/")}>Clear filters and start over</Button>
        </div>
      </div>
    </Card>
  );
}
