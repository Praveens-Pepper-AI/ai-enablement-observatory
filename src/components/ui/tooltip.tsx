"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

import { cn } from "@/lib/ui";

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <TooltipPrimitive.Provider delayDuration={220} skipDelayDuration={300}>
      {children}
    </TooltipPrimitive.Provider>
  );
}

/**
 * Tooltips carry the definition of a term or the caveat attached to a number.
 * The trigger is always focusable, so keyboard users get the same explanation.
 */
export function Tooltip({
  content,
  children,
  side = "top",
  className,
}: {
  content: ReactNode;
  children: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            "z-50 max-w-xs rounded-md border border-line bg-raised px-2.5 py-2 text-[12px] leading-relaxed text-ink pop-shadow animate-pop",
            className,
          )}
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-[var(--surface-raised)]" width={10} height={5} />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/**
 * A dotted-underline term that reveals its definition on hover or focus.
 * Every piece of jargon in the product uses this the first time it appears.
 */
export function Term({ definition, children }: { definition: ReactNode; children: ReactNode }) {
  return (
    <Tooltip content={definition}>
      <button
        type="button"
        className="cursor-help border-b border-dotted border-line-strong text-left font-medium text-ink decoration-dotted"
      >
        {children}
      </button>
    </Tooltip>
  );
}

/** A small circled question mark that opens an explanation. */
export function InfoHint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip content={children}>
      <button
        type="button"
        aria-label={label}
        className="inline-flex size-4 shrink-0 items-center justify-center rounded-full border border-line text-[9px] font-bold leading-none text-faint transition-colors hover:border-line-strong hover:text-muted"
      >
        i
      </button>
    </Tooltip>
  );
}
