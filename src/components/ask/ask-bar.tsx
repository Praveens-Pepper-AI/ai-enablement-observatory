"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { cn } from "@/lib/ui";
import { useAsk } from "./ask-context";
import { AskGlyph } from "./ask-glyph";
import { pageLabel } from "./ask-suggestions";

/**
 * The floating resident bar — bottom-centre on every route.
 *
 * Adapted from an internal assistant bar, keeping its proportions and behaviour: a
 * single pill with a hairline border and the overlay shadow, an expanded state
 * carrying identity plus a live status line, a collapsed state that is just the
 * glyph and a name, and a collapse preference persisted to localStorage so it
 * survives a reload.
 *
 * What changed is the status line. That surface reports operational state — chat
 * model, breaker, spend today. There is no model and no spend here, so
 * inventing that row would be the one dishonest thing this concept could do.
 * It reports what is actually true instead: this is a preview, the data is
 * synthetic, and here is the page a question would be asked about.
 *
 * The bar is centred on the *content* column rather than the viewport: this
 * dashboard has a fixed left sidebar, and when the sidecar is open the bar
 * shifts again so it can never sit on top of the panel's composer.
 */

const COLLAPSE_KEY = "ai-usage-ask-bar-collapsed";

export function AskBar() {
  const pathname = usePathname();
  const { open, isDesktop, toggle, registerTrigger } = useAsk();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      // A blocked storage API must not stop the bar rendering.
    }
  }, []);

  const persistCollapsed = useCallback((next: boolean) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  }, []);

  const sidecarOpen = open && isDesktop === true;

  return (
    <div
      data-ask-bar
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4",
        // Centre within the content column, clear of the fixed sidebar.
        "lg:pl-[232px]",
        // And clear of the sidecar when it is open, so the bar can never cover
        // the panel's composer. Keyed to `xl` to match ASK_SIDECAR_MIN_WIDTH —
        // below that the panel is a sheet and there is nothing to clear.
        sidecarOpen && "xl:pr-[400px]",
      )}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => persistCollapsed(false)}
          aria-label="Expand the Ask the estate bar"
          className={cn(
            "pointer-events-auto inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3",
            "border border-line bg-surface pop-shadow",
            "text-[12.5px] font-medium text-ink transition-colors hover:bg-sunken",
          )}
        >
          <AskGlyph size={15} />
          Ask the estate
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 text-faint">
            <path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <div
          className={cn(
            "pointer-events-auto flex max-w-[min(92vw,680px)] items-center gap-2.5 rounded-full py-1.5 pl-2 pr-2",
            "border border-line bg-surface pop-shadow",
          )}
        >
          <AskGlyph size={17} />
          <span className="shrink-0 text-[12.5px] font-semibold text-ink">Ask the estate</span>

          {/* Status line — what is true, in place of model · breaker · spend. */}
          <div className="flex min-w-0 items-center gap-2 text-[11.5px] text-muted">
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-caution" />
              Concept preview
            </span>
            <span aria-hidden="true" className="hidden text-faint sm:inline">·</span>
            <span className="hidden shrink-0 whitespace-nowrap sm:inline">Synthetic data</span>
            <span aria-hidden="true" className="hidden text-faint md:inline">·</span>
            <span className="hidden truncate md:inline">{pageLabel(pathname)}</span>
          </div>

          <div className="ml-1 flex shrink-0 items-center gap-1">
            <button
              ref={registerTrigger}
              type="button"
              onClick={toggle}
              aria-expanded={open}
              aria-controls="ask-panel"
              className={cn(
                "rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors",
                open
                  ? "bg-sunken text-ink hover:bg-raised"
                  : "bg-accent text-white hover:bg-accent-hover",
              )}
            >
              {open ? "Close" : "Ask"}
            </button>
            <button
              type="button"
              onClick={() => persistCollapsed(true)}
              aria-label="Collapse the Ask the estate bar"
              className="grid size-7 place-items-center rounded-full text-faint transition-colors hover:bg-sunken hover:text-ink"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
                <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
