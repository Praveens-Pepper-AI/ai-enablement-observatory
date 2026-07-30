"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

import { countActiveFilters, describeActiveFilters } from "@/lib/ask-view";
import { formatDate } from "@/lib/dates";
import { cn, formatInteger } from "@/lib/ui";
import { useAsk } from "./ask-context";
import { AskGlyph } from "./ask-glyph";
import {
  COULD_ANSWER,
  COULD_NEVER_ANSWER,
  pageLabel,
  suggestionsForPage,
} from "./ask-suggestions";

/**
 * The panel body — identity, honest status, context, remit, composer.
 *
 * Adapted from an internal assistant sidecar, context card and composer.
 * The structure is the same (header · context card · expandable "what it knows"
 * · transcript region · chips + composer). Everything that surface fills with live
 * operational state — chat model, spend today, breaker — is replaced with the
 * context that matters here, and nothing pretends a model is connected.
 *
 * The hard rule this component is held to: it must never produce an analytical
 * answer. A question the reader types is echoed back as their own words, and the
 * only thing that follows is an explicit statement that nothing is connected.
 * Fabricating a plausible-looking answer in a concept is how a demo becomes a
 * claim someone repeats in a meeting.
 *
 * All *semantic* state — draft, submitted questions, remit toggle — lives in
 * `AskProvider`, not here, because this component is mounted by whichever
 * presentation currently applies. Anything held locally would be discarded the
 * moment a reader crossed the breakpoint mid-sentence.
 */

export interface AskMeta {
  latestScanDate: string;
  repositoryCount: number;
  catalogVersion: string;
}

const MAX_COMPOSER_HEIGHT = 160;

function autosize(element: HTMLTextAreaElement): void {
  element.style.height = "auto";
  element.style.height = `${Math.min(element.scrollHeight, MAX_COMPOSER_HEIGHT)}px`;
}

export function AskPanel({
  meta,
  onClose,
  closeRef,
  onEscape,
}: {
  meta: AskMeta;
  onClose: () => void;
  /** Focused when the panel opens, so the panel is immediately keyboard-reachable. */
  closeRef?: React.Ref<HTMLButtonElement>;
  /** Desktop only — the sheet gets Escape handling from Radix instead. */
  onEscape?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { draft, setDraft, asked, submitDraft, remitOpen, setRemitOpen } = useAsk();

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const resultRef = useRef<HTMLLIElement | null>(null);
  const previousAskedCount = useRef(asked.length);

  const page = pageLabel(pathname);
  const suggestions = suggestionsForPage(pathname);

  // The estate total plus how many filters are narrowing the view, rather than
  // the filtered population: that number is computed per page on the server, and
  // a second copy in client chrome is how two figures end up disagreeing on
  // screen. The count itself goes through the canonical filter parser, so an
  // invalid value or an explicitly-written default never reads as "filtered".
  const activeFilters = countActiveFilters(searchParams);

  // Restore the composer's height from the shared draft. Needed because this
  // component remounts whenever the presentation changes, and a restored draft
  // would otherwise render into a one-row box.
  useLayoutEffect(() => {
    if (inputRef.current) autosize(inputRef.current);
  }, [draft]);

  // Bring the newest result into view without taking focus. On a short panel the
  // notice can land below the fold, so a reader who pressed Enter would see
  // nothing happen at all. `block: "nearest"` scrolls the panel's own scroller
  // and never the page underneath.
  useEffect(() => {
    if (asked.length <= previousAskedCount.current) {
      previousAskedCount.current = asked.length;
      return;
    }
    previousAskedCount.current = asked.length;
    resultRef.current?.scrollIntoView({ block: "nearest" });
  }, [asked.length]);

  const applySuggestion = (question: string): void => {
    setDraft(question);
    inputRef.current?.focus();
  };

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col bg-surface"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !onEscape) return;
        event.stopPropagation();
        onEscape();
      }}
    >
      {/* Identity */}
      <header className="flex shrink-0 items-center gap-2.5 border-b border-line px-4 py-3">
        <AskGlyph size={18} />
        <div className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-[13.5px] font-semibold text-ink">Ask the estate</span>
          <span className="truncate text-[11px] text-faint">repository evidence analyst</span>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close Ask the estate"
          className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink"
        >
          <svg viewBox="0 0 14 14" aria-hidden="true" className="size-3.5">
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* The status that governs everything below it. */}
        <div className="border-b border-line px-4 py-3">
          <p className="flex items-center gap-2 text-[12px] font-medium text-ink">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-caution" />
            Concept preview · not connected
          </p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
            This surface is a design concept. No model is running and nothing queries the
            estate, so it cannot answer a question — it only shows what asking one would
            feel like.
          </p>
        </div>

        {/* Context — what a connected assistant would be looking at. */}
        <div className="border-b border-line px-4 py-3">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-card border border-line bg-sunken px-3.5 py-3">
            <ContextField label="Data" value="Synthetic" note="no GitLab instance" />
            <ContextField label="Current page" value={page} />
            <ContextField label="Latest sweep" value={formatDate(meta.latestScanDate)} />
            <ContextField
              label="Estate"
              value={`${formatInteger(meta.repositoryCount)} repositories`}
              note={describeActiveFilters(activeFilters)}
            />
          </dl>
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-faint">
            Everything in scope here is <span className="text-muted">repository-visible
            configuration</span> — files that exist to set an AI coding tool up. Rates keep
            their denominator when evidence filters narrow the view, and repositories the
            scanner could not read stay <span className="text-muted">unknown</span> rather
            than counting as no evidence.
          </p>
        </div>

        {/* Remit — expandable, and it names its own limits. */}
        <div className="border-b border-line">
          <button
            type="button"
            onClick={() => setRemitOpen(!remitOpen)}
            aria-expanded={remitOpen}
            className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-sunken"
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className={cn(
                "size-3.5 shrink-0 text-faint transition-transform",
                remitOpen && "rotate-90",
              )}
            >
              <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[12.5px] font-medium text-ink">
              What this assistant could answer
            </span>
          </button>

          {remitOpen ? (
            <div className="space-y-3 border-t border-line px-4 py-3">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                  Could answer
                </p>
                <ul className="space-y-1.5">
                  {COULD_ANSWER.map((item) => (
                    <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-muted">
                      <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-positive" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                  Could never answer
                </p>
                <ul className="space-y-1.5">
                  {COULD_NEVER_ANSWER.map((item) => (
                    <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-muted">
                      <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-critical" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>

        {/* Transcript region — the reader's own words, and nothing invented. */}
        <div className="px-4 py-4">
          {asked.length === 0 ? (
            <p className="mx-auto max-w-[36ch] text-center text-[12.5px] leading-relaxed text-faint">
              Ask about coverage, where configuration is concentrated, or what a signature
              can and cannot prove. Pick a suggestion below to see the shape of a question
              this surface is built for.
            </p>
          ) : (
            <ul className="space-y-3">
              {asked.map((question, index) => (
                <li key={`${index}-${question}`} className="flex justify-end">
                  <p className="max-w-[85%] rounded-card border border-accent-line bg-accent-soft px-3 py-2 text-[12.5px] leading-relaxed text-ink">
                    {question}
                  </p>
                </li>
              ))}
              <li
                ref={resultRef}
                className="rounded-card border border-caution/40 bg-caution-soft px-3 py-2.5"
              >
                <p className="text-[12px] font-medium text-ink">Not connected in this concept</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                  Your question was not sent anywhere and nothing was generated. A working
                  version would answer only from the scan evidence behind this dashboard, and
                  would show the repositories and signatures it drew on.
                </p>
              </li>
            </ul>
          )}
        </div>
      </div>

      {/*
        Submitting produces no visible change for a screen-reader user unless it
        is announced: the notice is far from the composer, and focus deliberately
        stays put. `polite` so it waits for a pause rather than interrupting.
        The count varies the text, which is what makes a second identical
        question announce at all.
      */}
      <p role="status" aria-live="polite" className="sr-only">
        {asked.length === 0
          ? ""
          : `Question ${asked.length} recorded. Not connected in this concept — nothing was sent and no answer was generated.`}
      </p>

      {/* Composer */}
      <div className="shrink-0 border-t border-line px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.id}
              type="button"
              onClick={() => applySuggestion(suggestion.question)}
              title={suggestion.question}
              className="rounded-full border border-line px-2.5 py-1 text-[11.5px] font-medium text-muted transition-colors hover:bg-sunken hover:text-ink"
            >
              {suggestion.label}
            </button>
          ))}
        </div>

        <div className="rounded-card border border-line bg-surface focus-within:border-line-strong">
          <label htmlFor="ask-input" className="sr-only">
            Ask a question about repository evidence
          </label>
          <textarea
            id="ask-input"
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              autosize(event.target);
            }}
            onKeyDown={(event) => {
              // `isComposing` guards an IME: while composing Japanese, Chinese or
              // Korean text, Enter commits the candidate rather than sending, and
              // submitting there would send a half-finished word.
              if (event.key !== "Enter" || event.shiftKey) return;
              if (event.nativeEvent.isComposing) return;
              event.preventDefault();
              submitDraft();
            }}
            placeholder="Ask about the evidence in this view…"
            className="block w-full resize-none bg-transparent px-3 pt-2.5 text-[12.5px] leading-relaxed text-ink placeholder:text-faint focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
            <span className="px-1 text-[11px] text-faint">Enter to send · Shift+Enter for a line</span>
            <button
              type="button"
              onClick={submitDraft}
              disabled={draft.trim().length === 0}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors",
                // This dashboard's primary treatment (see ui/controls.tsx),
                // not the source surface's ink-on-page pill.
                "bg-accent text-white hover:bg-accent-hover",
                "disabled:cursor-not-allowed disabled:opacity-40",
              )}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
                <path d="M2.5 8h9M8 4.5 11.5 8 8 11.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ContextField({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-faint">{label}</dt>
      <dd className="truncate text-[12.5px] font-medium text-ink">{value}</dd>
      {note ? <dd className="truncate text-[11px] text-faint">{note}</dd> : null}
    </div>
  );
}
