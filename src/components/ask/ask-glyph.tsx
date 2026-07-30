import { cn } from "@/lib/ui";

/**
 * The resident's mark.
 *
 * Structurally adapted from an internal assistant glyph — an inset, hairline-ringed
 * tile with a `currentColor` line drawing inside, so it inherits ink in both
 * themes and never needs a brand colour. The drawing itself is this product's
 * own: the repository rows from the sidebar's Repositories icon, under a lens.
 * It says "search the repositories", which is the entire remit.
 */
export function AskGlyph({ className, size = 18 }: { className?: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-md",
        "border border-line bg-sunken text-ink",
        className,
      )}
      style={{ width: size + 10, height: size + 10 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* repository rows */}
        <rect x="3" y="4" width="14" height="4" rx="1" />
        <rect x="3" y="12" width="7" height="4" rx="1" />
        {/* the lens over them */}
        <circle cx="15.5" cy="14.5" r="4" />
        <path d="M18.6 17.6 21.5 20.5" />
      </svg>
    </span>
  );
}
