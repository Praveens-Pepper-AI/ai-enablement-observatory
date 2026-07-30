"use client";

import { useEffect, useState } from "react";

import type { FacetOption, FacetOptions } from "@/lib/facets";
import { DEFAULT_STALENESS_DAYS, describeScope, hasActiveFilters } from "@/lib/filters";
import { formatDate } from "@/lib/dates";
import {
  ADOPTION_STAGES,
  ADOPTION_STAGE_DESCRIPTION,
  ADOPTION_STAGE_LABEL,
  CONFIDENCE_LABEL,
  CONFIDENCE_LEVELS,
  EVIDENCE_CATEGORIES,
  EVIDENCE_CATEGORY_LABEL,
  TOOL_FAMILIES,
  TOOL_FAMILY_LABEL,
  TOOL_FAMILY_NOTE,
} from "@/lib/types";
import { FAMILY_COLOR, STAGE_COLOR, cn } from "@/lib/ui";
import { Button, Popover, SegmentedControl, Select, Switch } from "@/components/ui/controls";
import { InfoHint, Tooltip } from "@/components/ui/tooltip";

import { FacetPopover, FacetTrigger } from "./facet-popover";
import { useFilters } from "./filter-context";

const STAGE_OPTIONS: FacetOption[] = ADOPTION_STAGES.map((stage) => ({
  value: stage,
  label: ADOPTION_STAGE_LABEL[stage],
  sublabel: ADOPTION_STAGE_DESCRIPTION[stage],
  count: 0,
}));

const FAMILY_OPTIONS: FacetOption[] = TOOL_FAMILIES.map((family) => ({
  value: family,
  label: TOOL_FAMILY_LABEL[family],
  sublabel: TOOL_FAMILY_NOTE[family],
  count: 0,
}));

const CATEGORY_OPTIONS: FacetOption[] = EVIDENCE_CATEGORIES.map((category) => ({
  value: category,
  label: EVIDENCE_CATEGORY_LABEL[category],
  count: 0,
}));

const WINDOW_PRESETS = [
  { weeks: 4, label: "4 weeks" },
  { weeks: 13, label: "13 weeks" },
  { weeks: 26, label: "26 weeks" },
  { weeks: 52, label: "12 months" },
] as const;

export function FilterBar({ options }: { options: FacetOptions }) {
  const { filters, update, toggle, reset, isPending } = useFilters();
  const active = hasActiveFilters(filters);

  const firstRun = options.runDates[0] ?? "";
  const lastRun = options.runDates[options.runDates.length - 1] ?? "";
  const windowStart = filters.from ?? firstRun;
  const windowEnd = filters.to ?? lastRun;

  const applyPreset = (weeks: number): void => {
    const index = Math.max(0, options.runDates.length - weeks);
    update({ from: options.runDates[index] ?? firstRun, to: null });
  };

  const activeWeeks =
    options.runDates.indexOf(windowEnd) - options.runDates.indexOf(windowStart) + 1;

  return (
    <div className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto max-w-[1600px] px-6 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint">
            Filters
          </span>

          <FacetPopover
            label="Organisation"
            options={options.organizations}
            selected={filters.organizations}
            onToggle={(value) => toggle("organizations", value)}
            onClear={() => update({ organizations: [] })}
            footnote="Top-level GitLab groups. Counts are repositories in the whole estate."
          />

          <FacetPopover
            label="Group"
            options={options.groups}
            selected={filters.groups}
            onToggle={(value) => toggle("groups", value)}
            onClear={() => update({ groups: [] })}
            searchable
            width="w-80"
            footnote="Selecting a group includes every subgroup beneath it."
          />

          <FacetPopover
            label="Tooling"
            options={FAMILY_OPTIONS}
            selected={filters.families}
            onToggle={(value) => toggle("families", value)}
            onClear={() => update({ families: [] })}
            swatchFor={(value) => FAMILY_COLOR[value as keyof typeof FAMILY_COLOR]}
            footnote="Matches repositories carrying at least one artifact from the selected families."
          />

          <FacetPopover
            label="Stage"
            options={STAGE_OPTIONS}
            selected={filters.stages}
            onToggle={(value) => toggle("stages", value)}
            onClear={() => update({ stages: [] })}
            swatchFor={(value) => STAGE_COLOR[value as keyof typeof STAGE_COLOR]}
            width="w-80"
            footnote="Stage describes how deeply tooling is configured — not how much anyone uses it."
          />

          <EvidencePopover />

          <RepositoryPopover options={options} />

          <WindowPopover
            runDates={options.runDates}
            windowStart={windowStart}
            windowEnd={windowEnd}
            activeWeeks={activeWeeks}
            isCustom={filters.from !== null || filters.to !== null}
            onPreset={applyPreset}
            onChange={(patch) => update(patch)}
          />

          <div className="ml-auto flex items-center gap-1.5">
            <SearchBox value={filters.query} onChange={(query) => update({ query })} />
            {active ? (
              <Button variant="ghost" size="sm" onClick={reset} title="Clear every filter">
                Reset
              </Button>
            ) : null}
            {isPending ? (
              <span className="text-[11px] text-faint" role="status">
                Updating…
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <StalenessControl />
          <ActiveChips options={options} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function EvidencePopover() {
  const { filters, update, toggle } = useFilters();
  const count =
    filters.categories.length +
    filters.confidence.length +
    (filters.artifactState === "current" ? 0 : 1);

  return (
    <Popover
      className="w-80"
      trigger={<FacetTrigger label="Evidence" selectedCount={count} />}
    >
      <div className="px-2 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
          Artifact state
        </p>
        <div className="mt-1.5">
          <SegmentedControl
            label="Artifact state"
            value={filters.artifactState}
            onChange={(value) => update({ artifactState: value })}
            options={[
              { value: "current", label: "Current", title: "Artifacts present at the end of the window" },
              { value: "removed", label: "Removed", title: "Artifacts deleted during or before the window" },
              { value: "any", label: "Either", title: "Ignore whether the artifact still exists" },
            ]}
          />
        </div>
      </div>

      <div className="border-t border-line px-2 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
          Confidence
        </p>
      </div>
      {CONFIDENCE_LEVELS.map((level) => (
        <label
          key={level}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] transition-colors hover:bg-sunken"
        >
          <input
            type="checkbox"
            checked={filters.confidence.includes(level)}
            onChange={() => toggle("confidence", level)}
            className="size-3.5 accent-[var(--accent)]"
          />
          <span className="flex-1 text-ink">{CONFIDENCE_LABEL[level]}</span>
          <span className="text-[11px] text-faint">
            {level === "high"
              ? "dedicated file"
              : level === "medium"
                ? "shared file or dependency"
                : "heuristic"}
          </span>
        </label>
      ))}

      <div className="border-t border-line px-2 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
          Evidence category
        </p>
      </div>
      <div className="max-h-52 overflow-y-auto">
        {CATEGORY_OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] transition-colors hover:bg-sunken"
          >
            <input
              type="checkbox"
              checked={(filters.categories as string[]).includes(option.value)}
              onChange={() => toggle("categories", option.value)}
              className="size-3.5 accent-[var(--accent)]"
            />
            <span className="flex-1 text-ink">{option.label}</span>
          </label>
        ))}
      </div>
    </Popover>
  );
}

function RepositoryPopover({ options }: { options: FacetOptions }) {
  const { filters, update, toggle } = useFilters();
  const count =
    filters.languages.length +
    (filters.archived === "active" ? 0 : 1) +
    (filters.ownership === "any" ? 0 : 1) +
    (filters.scan === "any" ? 0 : 1);

  return (
    <Popover
      className="w-80"
      trigger={<FacetTrigger label="Repository" selectedCount={count} />}
    >
      <div className="space-y-2.5 px-2 py-2">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            Status
          </p>
          <SegmentedControl
            label="Repository status"
            value={filters.archived}
            onChange={(value) => update({ archived: value })}
            options={[
              { value: "active", label: "Active" },
              { value: "archived", label: "Archived" },
              { value: "all", label: "Both" },
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            Ownership
            <InfoHint label="About ownership">
              Resolved from a CODEOWNERS file, or inherited from group membership. Repositories
              where neither resolves are shown as unknown — a real and common state in a large
              estate.
            </InfoHint>
          </p>
          <SegmentedControl
            label="Ownership"
            value={filters.ownership}
            onChange={(value) => update({ ownership: value })}
            options={[
              { value: "any", label: "Any" },
              { value: "known", label: "Owned" },
              { value: "unknown", label: "Unknown" },
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            Latest scan
            <InfoHint label="About scan status">
              Whether the most recent sweep could read the repository in full. Repositories we
              could not read are never counted as &ldquo;no evidence&rdquo;.
            </InfoHint>
          </p>
          <SegmentedControl
            label="Latest scan outcome"
            value={filters.scan}
            onChange={(value) => update({ scan: value })}
            options={[
              { value: "any", label: "Any" },
              { value: "clean", label: "Scanned" },
              { value: "issues", label: "Not fully read" },
            ]}
          />
        </div>
      </div>

      <div className="border-t border-line px-2 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
          Programming language
        </p>
      </div>
      <div className="max-h-48 overflow-y-auto">
        {options.languages.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] transition-colors hover:bg-sunken"
          >
            <input
              type="checkbox"
              checked={filters.languages.includes(option.value)}
              onChange={() => toggle("languages", option.value)}
              className="size-3.5 accent-[var(--accent)]"
            />
            <span className="flex-1 truncate text-ink">{option.label}</span>
            <span className="numeric text-[11px] text-faint">{option.count}</span>
          </label>
        ))}
      </div>
    </Popover>
  );
}

function WindowPopover({
  runDates,
  windowStart,
  windowEnd,
  activeWeeks,
  isCustom,
  onPreset,
  onChange,
}: {
  runDates: string[];
  windowStart: string;
  windowEnd: string;
  activeWeeks: number;
  isCustom: boolean;
  onPreset: (weeks: number) => void;
  onChange: (patch: { from?: string | null; to?: string | null }) => void;
}) {
  const dateOptions = runDates.map((date) => ({ value: date, label: formatDate(date) }));

  return (
    <Popover
      className="w-80"
      trigger={<FacetTrigger label="Window" selectedCount={isCustom ? 1 : 0} />}
    >
      <div className="space-y-2.5 px-2 py-2">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            Evidence window
          </p>
          <div className="flex flex-wrap gap-1">
            {WINDOW_PRESETS.map((preset) => (
              <Button
                key={preset.weeks}
                size="sm"
                variant={activeWeeks === preset.weeks ? "primary" : "secondary"}
                onClick={() => onPreset(preset.weeks)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>

        <Select
          label="From"
          value={windowStart}
          options={dateOptions}
          onChange={(value) => onChange({ from: value })}
          className="justify-between"
        />
        <Select
          label="To"
          value={windowEnd}
          options={dateOptions}
          onChange={(value) => onChange({ to: value })}
          className="justify-between"
        />

        <p className="text-[11px] leading-relaxed text-faint">
          Ending the window early rebuilds artifact state as it stood on that sweep — a
          point-in-time view, not a filter on today&rsquo;s data.
        </p>

        {isCustom ? (
          <Button size="sm" variant="ghost" onClick={() => onChange({ from: null, to: null })}>
            Reset to full window
          </Button>
        ) : null}
      </div>
    </Popover>
  );
}

/**
 * The staleness control sits in the bar itself rather than behind a popover.
 * The default view hides 30–40% of the estate, and a hidden default that large
 * has to be visible and adjustable without hunting for it.
 */
function StalenessControl() {
  const { filters, update } = useFilters();
  const [draft, setDraft] = useState(String(filters.stalenessDays));

  useEffect(() => {
    setDraft(String(filters.stalenessDays));
  }, [filters.stalenessDays]);

  const commit = (): void => {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== filters.stalenessDays) {
      update({ stalenessDays: Math.min(3650, parsed) });
    } else {
      setDraft(String(filters.stalenessDays));
    }
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-md border px-2.5 py-1",
        filters.includeStale ? "border-line bg-surface" : "border-caution/40 bg-caution-soft",
      )}
    >
      <Tooltip
        content={
          <>
            <strong>Staleness threshold.</strong> A repository with no push activity for longer
            than this is treated as dormant. By default those repositories are excluded from every
            number on screen, because a dormant repository&rsquo;s configuration says nothing about
            what teams are doing now. Turn the switch on to put them back.
          </>
        }
      >
        <button
          type="button"
          className="cursor-help border-b border-dotted border-line-strong text-[12px] font-medium text-ink"
        >
          Staleness
        </button>
      </Tooltip>

      <div className="flex items-center gap-1">
        <label htmlFor="staleness-days" className="sr-only">
          Staleness threshold in days
        </label>
        <input
          id="staleness-days"
          type="number"
          min={1}
          max={3650}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
          }}
          className="numeric h-6 w-14 rounded border border-line bg-surface px-1.5 text-[12px] text-ink"
        />
        <span className="text-[12px] text-muted">days</span>
        {filters.stalenessDays !== DEFAULT_STALENESS_DAYS ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-5 px-1 text-[11px]"
            ariaLabel={`Reset staleness threshold to ${DEFAULT_STALENESS_DAYS} days`}
            title={`Reset staleness threshold to ${DEFAULT_STALENESS_DAYS} days`}
            onClick={() => update({ stalenessDays: DEFAULT_STALENESS_DAYS })}
          >
            reset
          </Button>
        ) : null}
      </div>

      <Switch
        checked={filters.includeStale}
        onChange={(checked) => update({ includeStale: checked })}
        label="Include stale"
        description="Show repositories that have had no push activity within the threshold"
      />
    </div>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onChange(draft);
      }}
      className="relative"
    >
      <label htmlFor="repo-search" className="sr-only">
        Search repository paths
      </label>
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-faint"
      >
        <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <input
        id="repo-search"
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onChange(draft)}
        placeholder="Search paths…"
        className="h-8 w-44 rounded-md border border-line bg-surface pl-7 pr-2 text-[12.5px] text-ink placeholder:text-faint focus:w-56 transition-[width]"
      />
    </form>
  );
}

/** Removable summary of everything currently narrowing the view. */
function ActiveChips({ options }: { options: FacetOptions }) {
  const { filters, update, toggle } = useFilters();

  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];

  const labelFor = (list: FacetOption[], value: string): string =>
    list.find((option) => option.value === value)?.label ?? value;

  for (const id of filters.organizations) {
    chips.push({
      key: `org-${id}`,
      label: labelFor(options.organizations, id),
      onRemove: () => toggle("organizations", id),
    });
  }
  for (const id of filters.groups) {
    chips.push({
      key: `grp-${id}`,
      label: labelFor(options.groups, id),
      onRemove: () => toggle("groups", id),
    });
  }
  for (const family of filters.families) {
    chips.push({
      key: `fam-${family}`,
      label: TOOL_FAMILY_LABEL[family],
      onRemove: () => toggle("families", family),
    });
  }
  for (const stage of filters.stages) {
    chips.push({
      key: `stage-${stage}`,
      label: ADOPTION_STAGE_LABEL[stage],
      onRemove: () => toggle("stages", stage),
    });
  }
  for (const category of filters.categories) {
    chips.push({
      key: `cat-${category}`,
      label: EVIDENCE_CATEGORY_LABEL[category],
      onRemove: () => toggle("categories", category),
    });
  }
  for (const level of filters.confidence) {
    chips.push({
      key: `conf-${level}`,
      label: `${CONFIDENCE_LABEL[level]} confidence`,
      onRemove: () => toggle("confidence", level),
    });
  }
  for (const language of filters.languages) {
    chips.push({
      key: `lang-${language}`,
      label: language,
      onRemove: () => toggle("languages", language),
    });
  }
  if (filters.archived !== "active") {
    chips.push({
      key: "arch",
      label: filters.archived === "archived" ? "Archived only" : "Active + archived",
      onRemove: () => update({ archived: "active" }),
    });
  }
  if (filters.artifactState !== "current") {
    chips.push({
      key: "art",
      label: filters.artifactState === "removed" ? "Removed artifacts" : "Current or removed",
      onRemove: () => update({ artifactState: "current" }),
    });
  }
  if (filters.ownership !== "any") {
    chips.push({
      key: "own",
      label: filters.ownership === "known" ? "Owned" : "Unknown owner",
      onRemove: () => update({ ownership: "any" }),
    });
  }
  if (filters.scan !== "any") {
    chips.push({
      key: "scan",
      label: filters.scan === "clean" ? "Fully scanned" : "Not fully read",
      onRemove: () => update({ scan: "any" }),
    });
  }
  if (filters.from || filters.to) {
    chips.push({
      key: "window",
      label: `${formatDate(filters.from ?? options.runDates[0] ?? "")} → ${formatDate(
        filters.to ?? options.runDates[options.runDates.length - 1] ?? "",
      )}`,
      onRemove: () => update({ from: null, to: null }),
    });
  }
  if (filters.query.trim().length > 0) {
    chips.push({
      key: "q",
      label: `“${filters.query.trim()}”`,
      onRemove: () => update({ query: "" }),
    });
  }

  if (chips.length === 0) {
    return <p className="text-[11.5px] text-faint">{describeScope(filters)}</p>;
  }

  return (
    <ul className="flex flex-wrap items-center gap-1">
      {chips.map((chip) => (
        <li key={chip.key}>
          <button
            type="button"
            onClick={chip.onRemove}
            className="group inline-flex items-center gap-1 rounded-full border border-line bg-surface py-0.5 pl-2 pr-1 text-[11.5px] text-ink transition-colors hover:border-line-strong"
          >
            {chip.label}
            <span
              aria-hidden="true"
              className="flex size-3.5 items-center justify-center rounded-full text-faint transition-colors group-hover:bg-sunken group-hover:text-ink"
            >
              ×
            </span>
            <span className="sr-only">Remove filter</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
