import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import {
  TOOL_FAMILIES,
  type AdoptionStage,
  type Confidence,
  type ScanOutcome,
  type ToolFamily,
} from "./types";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Categorical colours resolve through CSS variables so both themes work. */
export const FAMILY_COLOR: Record<ToolFamily, string> = {
  claude_code: "var(--color-tool-1)",
  copilot: "var(--color-tool-2)",
  codex: "var(--color-tool-3)",
  cursor: "var(--color-tool-4)",
  gemini: "var(--color-tool-5)",
  mcp_internal: "var(--color-tool-6)",
  other_assistant: "var(--color-tool-7)",
  unattributed: "var(--color-tool-8)",
};

/** Stable draw order so the stacked chart never reshuffles between renders. */
export const FAMILY_ORDER: readonly ToolFamily[] = TOOL_FAMILIES;

export const STAGE_COLOR: Record<AdoptionStage, string> = {
  none: "var(--color-neutral-data)",
  experimenting: "var(--color-caution)",
  active: "var(--color-accent)",
  embedded: "var(--color-positive)",
  lapsed: "var(--color-critical)",
};

export const STAGE_CHIP: Record<AdoptionStage, string> = {
  none: "bg-sunken text-faint border-line",
  experimenting: "bg-caution-soft text-ink border-caution/40",
  active: "bg-accent-soft text-ink border-accent-line",
  embedded: "bg-positive-soft text-ink border-positive/40",
  lapsed: "bg-critical-soft text-ink border-critical/40",
};

export const CONFIDENCE_CHIP: Record<Confidence, string> = {
  high: "bg-positive-soft text-ink border-positive/40",
  medium: "bg-caution-soft text-ink border-caution/40",
  low: "bg-sunken text-muted border-line-strong",
};

export const SCAN_CHIP: Record<ScanOutcome, string> = {
  ok: "bg-positive-soft text-ink border-positive/40",
  partial: "bg-caution-soft text-ink border-caution/40",
  failed: "bg-critical-soft text-ink border-critical/40",
  skipped: "bg-sunken text-muted border-line-strong",
};

// ---------------------------------------------------------------------------
// Number formatting
// ---------------------------------------------------------------------------

const INTEGER = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export function formatInteger(value: number): string {
  return INTEGER.format(Math.round(value));
}

export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatDelta(value: number, digits = 1): string {
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return "no change";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)}`;
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

/** Plural helper that keeps sentences in the UI grammatical. */
export function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}
