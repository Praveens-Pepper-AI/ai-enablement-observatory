import type { ReactNode } from "react";

import { cn } from "@/lib/ui";

/** Standing notices that qualify the numbers on screen. */

export function Notice({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: "info" | "caution" | "critical";
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start gap-x-3 gap-y-2 rounded-card border px-4 py-3",
        tone === "info" && "border-accent-line bg-accent-soft",
        tone === "caution" && "border-caution/40 bg-caution-soft",
        tone === "critical" && "border-critical/40 bg-critical-soft",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold leading-snug text-ink">{title}</p>
        {children ? (
          <div className="mt-1 text-[12px] leading-relaxed text-muted">{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/**
 * One-line version of the measurement caveat.
 *
 * The full note is two paragraphs, which is the right length on the methodology
 * page and far too long at the foot of an executive summary. Here the claim is
 * stated in a sentence and the reasoning is one click away — the caveat still
 * travels with the numbers, without becoming a wall of text under them.
 */
export function MeasurementScopeLine({ className }: { className?: string }) {
  return (
    <p className={cn("text-[11.5px] leading-relaxed text-faint", className)}>
      These figures count <strong className="font-medium text-muted">configuration files in
      repositories</strong> — evidence that a team set a tool up, never that anyone used it or
      that anything got faster.{" "}
      <a href="/catalog" className="text-accent hover:text-accent-hover">
        How this is measured
      </a>
      .
    </p>
  );
}

/**
 * The standing caveat in full. Belongs on the methodology page, and anywhere a
 * reader has already chosen to go deeper.
 */
export function MeasurementScopeNote({ className }: { className?: string }) {
  return (
    <aside
      aria-label="What these figures measure"
      className={cn(
        "rounded-card border border-line bg-sunken px-5 py-4 text-[12px] leading-relaxed text-muted",
        className,
      )}
    >
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint">
        What these figures measure
      </p>
      <p>
        Every number here describes <strong className="font-semibold text-ink">files in
        repositories</strong>. A repository counts as enabled when a scan found an artifact that
        exists to configure an AI coding tool — an instruction file, a settings file, a set of
        custom commands.
      </p>
      <p className="mt-2">
        That is evidence a team <em>set a tool up</em>. It is not evidence that anyone used it,
        how often, or to what effect. A repository with a rich configuration may be dormant; a team
        that uses a tool constantly through their own editor leaves no trace here at all. Treat
        these figures as a floor on enablement and never as a measure of individual developer
        activity or productivity.
      </p>
    </aside>
  );
}
