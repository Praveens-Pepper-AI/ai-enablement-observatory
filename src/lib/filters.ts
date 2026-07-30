import type { IndexedDataset } from "./dataset";
import { computeSummaries, foldObservations } from "./derive";
import { daysBetween, isBefore, isOnOrAfter, isOnOrBefore } from "./dates";
import { SIGNATURE_BY_ID, isEnablementSignature } from "./signatures";
import {
  ADOPTION_STAGES,
  CONFIDENCE_LEVELS,
  EVIDENCE_CATEGORIES,
  TOOL_FAMILIES,
  type AdoptionStage,
  type ArtifactState,
  type Confidence,
  type EvidenceCategory,
  type Repository,
  type RepositorySummary,
  type ToolFamily,
} from "./types";

/**
 * The filter engine.
 *
 * URL search params are the single source of truth for filter state: every view
 * an executive lands on is a link they can send to someone else, and the back
 * button behaves. Nothing about the current view lives in component state.
 */

export type ArchivedFilter = "active" | "archived" | "all";
export type ArtifactStateFilter = "current" | "removed" | "any";
export type OwnershipFilter = "any" | "known" | "unknown";
export type ScanFilter = "any" | "clean" | "issues";

export interface FilterState {
  organizations: string[];
  groups: string[];
  families: ToolFamily[];
  stages: AdoptionStage[];
  categories: EvidenceCategory[];
  confidence: Confidence[];
  languages: string[];
  archived: ArchivedFilter;
  artifactState: ArtifactStateFilter;
  ownership: OwnershipFilter;
  scan: ScanFilter;
  /** Repositories with no push activity for longer than this are stale. */
  stalenessDays: number;
  /** When false (the default) stale repositories are excluded from every view. */
  includeStale: boolean;
  /** Evidence window start (ISO date). */
  from: string | null;
  /** Evidence window end (ISO date) — also the "as of" date for artifact state. */
  to: string | null;
  query: string;
  sort: SortKey;
  direction: "asc" | "desc";
  page: number;
}

export type SortKey =
  | "path"
  | "stage"
  | "artifacts"
  | "activity"
  | "firstEnabled"
  | "lastEvidence";

export const DEFAULT_STALENESS_DAYS = 60;
export const PAGE_SIZE = 25;

export const DEFAULT_FILTERS: FilterState = {
  organizations: [],
  groups: [],
  families: [],
  stages: [],
  categories: [],
  confidence: [],
  languages: [],
  archived: "active",
  artifactState: "current",
  ownership: "any",
  scan: "any",
  stalenessDays: DEFAULT_STALENESS_DAYS,
  includeStale: false,
  from: null,
  to: null,
  query: "",
  sort: "path",
  direction: "asc",
  page: 1,
};

// ---------------------------------------------------------------------------
// URL serialisation
// ---------------------------------------------------------------------------

export const PARAM_KEYS = {
  organizations: "org",
  groups: "grp",
  families: "fam",
  stages: "stage",
  categories: "cat",
  confidence: "conf",
  languages: "lang",
  archived: "arch",
  artifactState: "art",
  ownership: "own",
  scan: "scan",
  stalenessDays: "stale",
  includeStale: "incstale",
  from: "from",
  to: "to",
  query: "q",
  sort: "sort",
  direction: "dir",
  page: "page",
} as const;

export type SearchParamsInput = Record<string, string | string[] | undefined>;

function readList(input: SearchParamsInput, key: string): string[] {
  const raw = input[key];
  if (raw === undefined) return [];
  const values = Array.isArray(raw) ? raw : [raw];
  return values
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

function readOne(input: SearchParamsInput, key: string): string | null {
  const raw = input[key];
  if (raw === undefined) return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value && value.length > 0 ? value : null;
}

function restrict<T extends string>(values: string[], allowed: readonly T[]): T[] {
  const set = new Set<string>(allowed);
  return values.filter((v): v is T => set.has(v));
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseFilters(input: SearchParamsInput): FilterState {
  const archived = readOne(input, PARAM_KEYS.archived);
  const artifactState = readOne(input, PARAM_KEYS.artifactState);
  const ownership = readOne(input, PARAM_KEYS.ownership);
  const scan = readOne(input, PARAM_KEYS.scan);
  const sort = readOne(input, PARAM_KEYS.sort);
  const direction = readOne(input, PARAM_KEYS.direction);
  const staleRaw = readOne(input, PARAM_KEYS.stalenessDays);
  const pageRaw = readOne(input, PARAM_KEYS.page);
  const from = readOne(input, PARAM_KEYS.from);
  const to = readOne(input, PARAM_KEYS.to);

  const stalenessDays = staleRaw !== null && /^\d+$/.test(staleRaw) ? Number(staleRaw) : DEFAULT_STALENESS_DAYS;
  const page = pageRaw !== null && /^\d+$/.test(pageRaw) ? Math.max(1, Number(pageRaw)) : 1;

  return {
    organizations: readList(input, PARAM_KEYS.organizations),
    groups: readList(input, PARAM_KEYS.groups),
    families: restrict(readList(input, PARAM_KEYS.families), TOOL_FAMILIES),
    stages: restrict(readList(input, PARAM_KEYS.stages), ADOPTION_STAGES),
    categories: restrict(readList(input, PARAM_KEYS.categories), EVIDENCE_CATEGORIES),
    confidence: restrict(readList(input, PARAM_KEYS.confidence), CONFIDENCE_LEVELS),
    languages: readList(input, PARAM_KEYS.languages),
    archived: archived === "archived" || archived === "all" ? archived : "active",
    artifactState:
      artifactState === "removed" || artifactState === "any" ? artifactState : "current",
    ownership: ownership === "known" || ownership === "unknown" ? ownership : "any",
    scan: scan === "clean" || scan === "issues" ? scan : "any",
    stalenessDays: Math.max(1, Math.min(3650, stalenessDays)),
    includeStale: readOne(input, PARAM_KEYS.includeStale) === "1",
    from: from && ISO_DATE.test(from) ? from : null,
    to: to && ISO_DATE.test(to) ? to : null,
    query: readOne(input, PARAM_KEYS.query) ?? "",
    sort: isSortKey(sort) ? sort : "path",
    direction: direction === "desc" ? "desc" : "asc",
    page,
  };
}

function isSortKey(value: string | null): value is SortKey {
  return (
    value === "path" ||
    value === "stage" ||
    value === "artifacts" ||
    value === "activity" ||
    value === "firstEnabled" ||
    value === "lastEvidence"
  );
}

/** Serialises only what differs from the defaults, so URLs stay readable. */
export function serializeFilters(filters: FilterState): URLSearchParams {
  const params = new URLSearchParams();
  const setList = (key: string, values: string[]): void => {
    if (values.length > 0) params.set(key, values.join(","));
  };

  setList(PARAM_KEYS.organizations, filters.organizations);
  setList(PARAM_KEYS.groups, filters.groups);
  setList(PARAM_KEYS.families, filters.families);
  setList(PARAM_KEYS.stages, filters.stages);
  setList(PARAM_KEYS.categories, filters.categories);
  setList(PARAM_KEYS.confidence, filters.confidence);
  setList(PARAM_KEYS.languages, filters.languages);

  if (filters.archived !== DEFAULT_FILTERS.archived) params.set(PARAM_KEYS.archived, filters.archived);
  if (filters.artifactState !== DEFAULT_FILTERS.artifactState) {
    params.set(PARAM_KEYS.artifactState, filters.artifactState);
  }
  if (filters.ownership !== DEFAULT_FILTERS.ownership) params.set(PARAM_KEYS.ownership, filters.ownership);
  if (filters.scan !== DEFAULT_FILTERS.scan) params.set(PARAM_KEYS.scan, filters.scan);
  if (filters.stalenessDays !== DEFAULT_FILTERS.stalenessDays) {
    params.set(PARAM_KEYS.stalenessDays, String(filters.stalenessDays));
  }
  if (filters.includeStale) params.set(PARAM_KEYS.includeStale, "1");
  if (filters.from) params.set(PARAM_KEYS.from, filters.from);
  if (filters.to) params.set(PARAM_KEYS.to, filters.to);
  if (filters.query.trim().length > 0) params.set(PARAM_KEYS.query, filters.query.trim());
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set(PARAM_KEYS.sort, filters.sort);
  if (filters.direction !== DEFAULT_FILTERS.direction) params.set(PARAM_KEYS.direction, filters.direction);
  if (filters.page > 1) params.set(PARAM_KEYS.page, String(filters.page));

  return params;
}

// ---------------------------------------------------------------------------
// Application
// ---------------------------------------------------------------------------

/**
 * Facets that describe the *evidence* in a repository rather than the
 * repository itself. These narrow the numerator; they must never narrow the
 * denominator, or every filtered view reports 100%.
 */
export function hasEvidenceFacet(filters: FilterState): boolean {
  return (
    filters.families.length > 0 ||
    filters.categories.length > 0 ||
    filters.confidence.length > 0 ||
    filters.stages.length > 0 ||
    filters.artifactState === "removed"
  );
}

export interface FilteredView {
  /** Repositories passing every filter — the numerator. */
  repositories: Repository[];
  /**
   * Repositories passing the scope filters only, ignoring every evidence facet
   * — the denominator.
   *
   * Without this split, filtering to "Cursor" would report a 100% enablement
   * rate, because the only repositories left in view are the ones that have
   * Cursor. Keeping the population fixed turns that same click into the
   * question worth asking: how much of the estate carries this tool.
   */
  scopeRepositories: Repository[];
  /** True when an evidence facet is narrowing the numerator. */
  evidenceFacetActive: boolean;
  /** Summaries recomputed as of {@link asOf}, keyed by repository id. */
  summaryByRepositoryId: Map<string, RepositorySummary>;
  /** Artifact states as of {@link asOf}, keyed by repository id. */
  artifactStatesByRepositoryId: Map<string, ArtifactState[]>;
  /** The effective evidence-window end. */
  asOf: string;
  /** The effective evidence-window start. */
  windowStart: string;
  /** Repositories in scope before the staleness rule removed them. */
  staleExcludedCount: number;
  /** Repositories in the estate before any filter. */
  totalRepositoryCount: number;
  /** True when the artifact view is a point-in-time reconstruction, not "now". */
  isHistoricalView: boolean;
  filters: FilterState;
}

export function applyFilters(dataset: IndexedDataset, filters: FilterState): FilteredView {
  const latestScanDate = dataset.scanRuns[dataset.scanRuns.length - 1]?.startedAt ?? dataset.generatedAt;
  const firstScanDate = dataset.scanRuns[0]?.startedAt ?? dataset.generatedAt;
  const asOf = filters.to ?? latestScanDate;
  const windowStart = filters.from ?? firstScanDate;
  const isHistoricalView = asOf !== latestScanDate;

  // Reconstruct artifact state as of the window end. When the window ends at the
  // latest scan (the common case) the precomputed fold is reused.
  let artifactStatesByRepositoryId: Map<string, ArtifactState[]>;
  let summaryByRepositoryId: Map<string, RepositorySummary>;

  if (!isHistoricalView) {
    artifactStatesByRepositoryId = dataset.artifactStatesByRepositoryId;
    summaryByRepositoryId = dataset.summaryByRepositoryId;
  } else {
    const observations = dataset.observations.filter((o) => isOnOrBefore(o.observedAt, asOf));
    const states = foldObservations(observations);
    artifactStatesByRepositoryId = new Map();
    for (const state of states) {
      const list = artifactStatesByRepositoryId.get(state.repositoryId);
      if (list) list.push(state);
      else artifactStatesByRepositoryId.set(state.repositoryId, [state]);
    }
    const latestRunId = dataset.scanRuns[dataset.scanRuns.length - 1]?.id ?? "";
    const summaries = computeSummaries({
      repositories: dataset.repositories,
      artifactStates: states,
      latestScanTargets: dataset.scanTargets.filter((t) => t.scanRunId === latestRunId),
      today: dataset.generatedAt,
    });
    summaryByRepositoryId = new Map(summaries.map((s) => [s.repositoryId, s]));
  }

  const needle = filters.query.trim().toLowerCase();
  let staleExcludedCount = 0;
  const repositories: Repository[] = [];
  const scopeRepositories: Repository[] = [];
  const evidenceFacetActive = hasEvidenceFacet(filters);

  for (const repo of dataset.repositories) {
    const summary = summaryByRepositoryId.get(repo.id);
    if (!summary) continue;

    // --- Scope filters: properties of the repository itself. -----------------

    // A repository that did not exist yet cannot be part of the population for
    // a point-in-time view. Without this the headline divides by today's estate
    // while the weekly series divides by the estate as it stood, and the two
    // numbers disagree on screen.
    if (isBefore(asOf, repo.createdAt)) continue;

    if (!matchesScope(dataset, repo, filters)) continue;
    if (!matchesArchived(repo, filters.archived)) continue;
    if (!matchesLanguage(repo, filters.languages)) continue;
    if (!matchesOwnership(dataset, repo, filters.ownership)) continue;
    if (!matchesScan(summary, filters.scan)) continue;
    if (needle.length > 0 && !repo.pathWithNamespace.toLowerCase().includes(needle)) continue;

    // Staleness is evaluated against the dataset's reference date, not the
    // evidence window, because it describes the repository, not the evidence.
    const stale = daysBetween(repo.lastActivityAt, dataset.generatedAt) > filters.stalenessDays;
    if (stale && !filters.includeStale) {
      staleExcludedCount += 1;
      continue;
    }

    scopeRepositories.push(repo);

    // --- Evidence facets: properties of what was found inside it. ------------
    if (filters.stages.length > 0 && !filters.stages.includes(summary.stage)) continue;

    const states = artifactStatesByRepositoryId.get(repo.id) ?? [];
    if (!matchesEvidence(states, filters, windowStart, asOf)) continue;

    repositories.push(repo);
  }

  sortRepositories(repositories, summaryByRepositoryId, filters);

  return {
    repositories,
    scopeRepositories,
    evidenceFacetActive,
    summaryByRepositoryId,
    artifactStatesByRepositoryId,
    asOf,
    windowStart,
    staleExcludedCount,
    totalRepositoryCount: dataset.repositories.length,
    isHistoricalView,
    filters,
  };
}

function matchesScope(dataset: IndexedDataset, repo: Repository, filters: FilterState): boolean {
  if (filters.organizations.length > 0 && !filters.organizations.includes(repo.organizationId)) {
    return false;
  }
  if (filters.groups.length > 0) {
    const ancestors = dataset.groupAncestorsById.get(repo.groupId) ?? [repo.groupId];
    if (!filters.groups.some((id) => ancestors.includes(id))) return false;
  }
  return true;
}

function matchesArchived(repo: Repository, mode: ArchivedFilter): boolean {
  if (mode === "all") return true;
  return mode === "archived" ? repo.archived : !repo.archived;
}

function matchesLanguage(repo: Repository, languages: string[]): boolean {
  if (languages.length === 0) return true;
  return repo.languages.some((entry) => languages.includes(entry.language));
}

function matchesOwnership(
  dataset: IndexedDataset,
  repo: Repository,
  mode: OwnershipFilter,
): boolean {
  if (mode === "any") return true;
  const record = dataset.ownershipByRepositoryId.get(repo.id);
  const known = record !== undefined && record.source !== "unknown";
  return mode === "known" ? known : !known;
}

function matchesScan(summary: RepositorySummary, mode: ScanFilter): boolean {
  if (mode === "any") return true;
  const clean = summary.latestScanOutcome === "ok";
  return mode === "clean" ? clean : !clean;
}

/**
 * Evidence-level predicates.
 *
 * When no evidence facet is set, every repository stays in scope — otherwise the
 * adoption-rate denominator would silently become "repositories that already
 * have evidence", which is the single easiest way to produce a flattering lie.
 */
function matchesEvidence(
  states: ArtifactState[],
  filters: FilterState,
  windowStart: string,
  asOf: string,
): boolean {
  const wantsRemoved = filters.artifactState === "removed";
  const hasFacet =
    filters.families.length > 0 || filters.categories.length > 0 || filters.confidence.length > 0;

  if (!wantsRemoved && !hasFacet) return true;

  for (const state of states) {
    if (!isEnablementSignature(state.signatureId)) continue;
    const signature = SIGNATURE_BY_ID.get(state.signatureId);
    if (!signature) continue;

    if (filters.artifactState === "current" && !state.present) continue;
    if (wantsRemoved && state.present) continue;

    if (filters.families.length > 0 && !filters.families.includes(signature.toolFamily)) continue;
    if (filters.categories.length > 0 && !filters.categories.includes(signature.evidenceCategory)) {
      continue;
    }
    if (filters.confidence.length > 0 && !filters.confidence.includes(signature.confidence)) continue;

    // The evidence must have been seen inside the selected window.
    if (!isOnOrBefore(state.firstSeenAt, asOf)) continue;
    if (!isOnOrAfter(state.lastSeenAt, windowStart)) continue;

    return true;
  }

  return false;
}

const STAGE_ORDER: Record<AdoptionStage, number> = {
  none: 0,
  lapsed: 1,
  experimenting: 2,
  active: 3,
  embedded: 4,
};

function sortRepositories(
  repositories: Repository[],
  summaries: Map<string, RepositorySummary>,
  filters: FilterState,
): void {
  const sign = filters.direction === "asc" ? 1 : -1;
  repositories.sort((a, b) => {
    const sa = summaries.get(a.id);
    const sb = summaries.get(b.id);
    let result = 0;
    switch (filters.sort) {
      case "stage":
        result = (STAGE_ORDER[sa?.stage ?? "none"] ?? 0) - (STAGE_ORDER[sb?.stage ?? "none"] ?? 0);
        break;
      case "artifacts":
        result = (sa?.currentArtifactCount ?? 0) - (sb?.currentArtifactCount ?? 0);
        break;
      case "activity":
        result = a.lastActivityAt.localeCompare(b.lastActivityAt);
        break;
      case "firstEnabled":
        result = (sa?.firstEnabledAt ?? "").localeCompare(sb?.firstEnabledAt ?? "");
        break;
      case "lastEvidence":
        result = (sa?.lastEvidenceAt ?? "").localeCompare(sb?.lastEvidenceAt ?? "");
        break;
      default:
        result = a.pathWithNamespace.localeCompare(b.pathWithNamespace);
    }
    if (result === 0) result = a.pathWithNamespace.localeCompare(b.pathWithNamespace);
    return result * sign;
  });
}

/**
 * Plain-language summary of which repositories are on screen.
 *
 * This sentence has to track the staleness switch. It previously described the
 * default view unconditionally, so turning "include stale" on left it claiming
 * "activity in the last 60 days" while dormant repositories were visibly in the
 * table — the copy contradicting the data directly above it.
 *
 * Both branches name the threshold, because the threshold is editable and the
 * number in the sentence is the number in the input beside it.
 */
export function describeScope(filters: FilterState): string {
  const days = `${filters.stalenessDays} ${filters.stalenessDays === 1 ? "day" : "days"}`;

  const population =
    filters.archived === "archived"
      ? "archived repositories"
      : filters.archived === "all"
        ? "active and archived repositories"
        : "active repositories";

  return filters.includeStale
    ? `Showing ${population}, including those with no push in over ${days}.`
    : `Showing ${population} with a push in the last ${days}.`;
}

/** True when anything differs from the default view. Drives the "Reset" affordance. */
export function hasActiveFilters(filters: FilterState): boolean {
  const params = serializeFilters(filters);
  params.delete(PARAM_KEYS.page);
  params.delete(PARAM_KEYS.sort);
  params.delete(PARAM_KEYS.direction);
  return [...params.keys()].length > 0;
}
