import type { IndexedDataset } from "./dataset";
import { isOnOrAfter, isOnOrBefore } from "./dates";
import type { FilteredView } from "./filters";
import { SIGNATURE_BY_ID, isEnablementSignature } from "./signatures";
import {
  ADOPTION_STAGES,
  CONFIDENCE_LEVELS,
  EVIDENCE_CATEGORIES,
  TOOL_FAMILIES,
  type AdoptionStage,
  type Confidence,
  type EvidenceCategory,
  type ScanFailureReason,
  type ToolFamily,
} from "./types";

/**
 * Aggregations for the executive views.
 *
 * Two rules run through this file:
 *   1. The denominator is always stated. A rate without its denominator is a
 *      rhetorical device, not a measurement.
 *   2. Repositories we failed to scan are never counted as "not adopted". They
 *      are counted as unknown, and reported.
 */

export const ENABLED_STAGES: ReadonlySet<AdoptionStage> = new Set([
  "experimenting",
  "active",
  "embedded",
]);

// ---------------------------------------------------------------------------
// Headline
// ---------------------------------------------------------------------------

export interface HeadlineMetrics {
  /** Repositories passing the scope filters. Always the denominator. */
  inScope: number;
  /** Repositories that also pass the evidence facets. Equals inScope when none are set. */
  matched: number;
  /** Of those, how many carry at least one current enablement artifact. */
  enabled: number;
  /** enabled / inScope, 0–1. */
  enablementRate: number;
  /** Repositories whose artifacts were all removed. */
  lapsed: number;
  /** Repositories with no artifact ever observed. */
  never: number;
  /** Stage distribution over the in-scope set. */
  byStage: Record<AdoptionStage, number>;
  /** In-scope repositories the latest scan could not fully read. */
  unscanned: number;
  /** enabled / (inScope - unscanned). The honest rate. */
  rateAmongScanned: number;
  /** Distinct tool families with at least one current artifact in scope. */
  familiesInUse: number;
  /** Repositories that became enabled within the selected window. */
  newlyEnabledInWindow: number;
  /** Repositories that lapsed within the selected window. */
  lapsedInWindow: number;
  /** Mean repositories newly enabled per week over the last 8 weeks of the window. */
  velocityPerWeek: number;
  /** Same figure for the 8 weeks before that, for a trend arrow. */
  priorVelocityPerWeek: number;
  /** Repositories excluded by the staleness rule. */
  staleExcluded: number;
}

export function computeHeadline(dataset: IndexedDataset, view: FilteredView): HeadlineMetrics {
  // The stage distribution describes the population, so the depth bar always
  // sums to the denominator on the tile beside it.
  const byStage = emptyRecord(ADOPTION_STAGES);
  let unscanned = 0;

  for (const repo of view.scopeRepositories) {
    const summary = view.summaryByRepositoryId.get(repo.id);
    if (!summary) continue;
    byStage[summary.stage] += 1;
    if (summary.latestScanOutcome !== "ok") unscanned += 1;
  }

  // The numerator comes from the matched set: with no evidence facet selected
  // the two sets are identical, and with one selected this becomes "how much of
  // the estate carries the thing you asked about".
  const families = new Set<ToolFamily>();
  let enabled = 0;
  for (const repo of view.repositories) {
    const summary = view.summaryByRepositoryId.get(repo.id);
    if (!summary) continue;
    if (ENABLED_STAGES.has(summary.stage)) enabled += 1;
    for (const family of summary.currentToolFamilies) families.add(family);
  }

  const inScope = view.scopeRepositories.length;
  const matched = view.repositories.length;
  const scanned = Math.max(0, inScope - unscanned);
  const series = computeAdoptionSeries(dataset, view);

  const last = series.at(-1);
  const windowFirst = series[0];
  const newlyEnabledInWindow = Math.max(
    0,
    (last?.enabled ?? 0) - (windowFirst?.enabled ?? 0) + (last?.lapsedCumulative ?? 0) - (windowFirst?.lapsedCumulative ?? 0),
  );

  const velocityPerWeek = meanNewlyEnabled(series, series.length - 8, series.length);
  const priorVelocityPerWeek = meanNewlyEnabled(series, series.length - 16, series.length - 8);

  return {
    inScope,
    matched,
    enabled,
    enablementRate: inScope === 0 ? 0 : enabled / inScope,
    lapsed: byStage.lapsed,
    never: byStage.none,
    byStage,
    unscanned,
    rateAmongScanned: scanned === 0 ? 0 : enabled / scanned,
    familiesInUse: families.size,
    newlyEnabledInWindow,
    lapsedInWindow: Math.max(0, (last?.lapsedCumulative ?? 0) - (windowFirst?.lapsedCumulative ?? 0)),
    velocityPerWeek,
    priorVelocityPerWeek,
    staleExcluded: view.staleExcludedCount,
  };
}

function meanNewlyEnabled(series: AdoptionPoint[], from: number, to: number): number {
  const start = Math.max(0, from);
  const end = Math.min(series.length, to);
  if (end <= start) return 0;
  let sum = 0;
  for (let i = start; i < end; i += 1) sum += series[i]?.newlyEnabled ?? 0;
  return sum / (end - start);
}

// ---------------------------------------------------------------------------
// Weekly series
// ---------------------------------------------------------------------------

export interface AdoptionPoint {
  week: number;
  date: string;
  /** Repositories with at least one enablement artifact present that week. */
  enabled: number;
  /** In-scope repositories that existed by that week. */
  inScope: number;
  rate: number;
  /** Repositories that crossed from zero artifacts to one or more that week. */
  newlyEnabled: number;
  /** Cumulative count of repositories that have lapsed at least once. */
  lapsedCumulative: number;
  artifactsAdded: number;
  artifactsRemoved: number;
  artifactsUpdated: number;
  byFamily: Record<ToolFamily, number>;
  /** Scan coverage that week, across the whole estate (not filter-scoped). */
  coverage: number;
}

/**
 * Walks the observation log week by week to reconstruct how many repositories in
 * the current filter had evidence at each point. Uses difference arrays so the
 * whole series costs one pass over the observations.
 */
export function computeAdoptionSeries(
  dataset: IndexedDataset,
  view: FilteredView,
): AdoptionPoint[] {
  const runs = dataset.scanRuns;
  const weeks = runs.length;
  const weekIndexByDate = new Map<string, number>();
  runs.forEach((run, index) => weekIndexByDate.set(run.startedAt, index));

  const inWindow = (index: number): boolean => {
    const run = runs[index];
    if (!run) return false;
    return isOnOrAfter(run.startedAt, view.windowStart) && isOnOrBefore(run.startedAt, view.asOf);
  };

  const enabledPerWeek = new Int32Array(weeks);
  const inScopePerWeek = new Int32Array(weeks);
  const newlyEnabledPerWeek = new Int32Array(weeks);
  const lapsedPerWeek = new Int32Array(weeks);
  const added = new Int32Array(weeks);
  const removed = new Int32Array(weeks);
  const updated = new Int32Array(weeks);

  const familyPerWeek: Record<ToolFamily, Int32Array> = Object.fromEntries(
    TOOL_FAMILIES.map((family) => [family, new Int32Array(weeks)]),
  ) as Record<ToolFamily, Int32Array>;

  // Reused scratch buffers — one allocation for the whole computation.
  const cover = new Int32Array(weeks + 1);
  const familyCover: Record<ToolFamily, Int32Array> = Object.fromEntries(
    TOOL_FAMILIES.map((family) => [family, new Int32Array(weeks + 1)]),
  ) as Record<ToolFamily, Int32Array>;

  // A repository joins the denominator on the first sweep after it existed.
  for (const repo of view.scopeRepositories) {
    for (let w = 0; w < weeks; w += 1) {
      const run = runs[w];
      if (run && isOnOrAfter(run.startedAt, repo.createdAt)) {
        for (let k = w; k < weeks; k += 1) bump(inScopePerWeek, k);
        break;
      }
    }
  }

  for (const repo of view.repositories) {
    const observations = dataset.observationsByRepositoryId.get(repo.id) ?? [];
    if (observations.length === 0) continue;

    cover.fill(0);
    for (const family of TOOL_FAMILIES) familyCover[family].fill(0);

    // Turn the log into presence intervals, per signature.
    const openAt = new Map<string, number>();
    for (const obs of observations) {
      if (!isEnablementSignature(obs.signatureId)) continue;
      const week = weekIndexByDate.get(obs.observedAt);
      if (week === undefined) continue;
      const signature = SIGNATURE_BY_ID.get(obs.signatureId);
      if (!signature) continue;

      if (inWindow(week)) {
        if (obs.change === "added") bump(added, week);
        else if (obs.change === "removed") bump(removed, week);
        else if (obs.change === "updated") bump(updated, week);
      }

      if (obs.change === "added") {
        if (!openAt.has(obs.signatureId)) openAt.set(obs.signatureId, week);
      } else if (obs.change === "removed") {
        const start = openAt.get(obs.signatureId);
        if (start !== undefined) {
          closeInterval(cover, familyCover[signature.toolFamily], start, week);
          openAt.delete(obs.signatureId);
        }
      }
    }
    for (const [signatureId, start] of openAt) {
      const signature = SIGNATURE_BY_ID.get(signatureId);
      if (!signature) continue;
      closeInterval(cover, familyCover[signature.toolFamily], start, weeks);
    }

    // Prefix-sum the difference arrays into per-week presence counts.
    let running = 0;
    let wasEnabled = false;
    let hasLapsedOnce = false;
    for (let w = 0; w < weeks; w += 1) {
      running += cover[w] ?? 0;
      const enabledNow = running > 0;
      if (enabledNow) bump(enabledPerWeek, w);
      if (enabledNow && !wasEnabled) bump(newlyEnabledPerWeek, w);
      if (!enabledNow && wasEnabled && !hasLapsedOnce) {
        bump(lapsedPerWeek, w);
        hasLapsedOnce = true;
      }
      wasEnabled = enabledNow;
    }

    for (const family of TOOL_FAMILIES) {
      const diff = familyCover[family];
      const target = familyPerWeek[family];
      let familyRunning = 0;
      for (let w = 0; w < weeks; w += 1) {
        familyRunning += diff[w] ?? 0;
        if (familyRunning > 0) bump(target, w);
      }
    }
  }

  const points: AdoptionPoint[] = [];
  let lapsedCumulative = 0;
  for (let w = 0; w < weeks; w += 1) {
    lapsedCumulative += lapsedPerWeek[w] ?? 0;
    const run = runs[w];
    if (!run) continue;
    if (!inWindow(w)) continue;

    const enabled = enabledPerWeek[w] ?? 0;
    const inScope = inScopePerWeek[w] ?? 0;
    points.push({
      week: w,
      date: run.startedAt,
      enabled,
      inScope,
      rate: inScope === 0 ? 0 : enabled / inScope,
      newlyEnabled: newlyEnabledPerWeek[w] ?? 0,
      lapsedCumulative,
      artifactsAdded: added[w] ?? 0,
      artifactsRemoved: removed[w] ?? 0,
      artifactsUpdated: updated[w] ?? 0,
      byFamily: Object.fromEntries(
        TOOL_FAMILIES.map((family) => [family, familyPerWeek[family][w] ?? 0]),
      ) as Record<ToolFamily, number>,
      coverage: run.attempted === 0 ? 0 : (run.ok + run.partial) / run.attempted,
    });
  }

  return points;
}

/** Typed-array increment that satisfies noUncheckedIndexedAccess. */
function bump(target: Int32Array, index: number): void {
  target[index] = (target[index] ?? 0) + 1;
}

function closeInterval(
  cover: Int32Array,
  familyCover: Int32Array,
  start: number,
  end: number,
): void {
  if (end <= start) return;
  cover[start] = (cover[start] ?? 0) + 1;
  cover[end] = (cover[end] ?? 0) - 1;
  familyCover[start] = (familyCover[start] ?? 0) + 1;
  familyCover[end] = (familyCover[end] ?? 0) - 1;
}

// ---------------------------------------------------------------------------
// Breakdowns
// ---------------------------------------------------------------------------

export interface Breakdown<K extends string> {
  key: K;
  label: string;
  /** Repositories in scope for this bucket. */
  total: number;
  /** Repositories with current evidence. */
  enabled: number;
  rate: number;
}

export interface ScopeBreakdown extends Breakdown<string> {
  id: string;
  /** For groups: the org this group belongs to. */
  parentLabel: string | null;
  /** Repositories the latest scan could not fully read. */
  unscanned: number;
  /**
   * Change in enabled repositories across the window. Only populated when the
   * caller asks for it — computing it costs one series pass per bucket.
   */
  delta: number | null;
}

export function computeOrganizationBreakdown(
  dataset: IndexedDataset,
  view: FilteredView,
  options: { withMovement?: boolean } = {},
): ScopeBreakdown[] {
  const buckets = new Map<string, ScopeBreakdown>();
  for (const org of dataset.organizations) {
    buckets.set(org.id, {
      id: org.id,
      key: org.id,
      label: org.name,
      parentLabel: org.division,
      total: 0,
      enabled: 0,
      rate: 0,
      unscanned: 0,
      delta: null,
    });
  }
  accumulate(view, buckets, (repoId) => dataset.repositoryById.get(repoId)?.organizationId);
  const result = finalise(buckets);

  if (!options.withMovement) return result;

  // Where it stands and where it moved are the same executive question, so the
  // delta rides on the same row rather than filling a second card.
  return result.map((bucket) => {
    const repositories = view.repositories.filter((repo) => repo.organizationId === bucket.id);
    const scopeRepositories = view.scopeRepositories.filter(
      (repo) => repo.organizationId === bucket.id,
    );
    const series = computeAdoptionSeries(dataset, { ...view, repositories, scopeRepositories });
    return {
      ...bucket,
      delta: (series.at(-1)?.enabled ?? 0) - (series[0]?.enabled ?? 0),
    };
  });
}

export function computeGroupBreakdown(
  dataset: IndexedDataset,
  view: FilteredView,
  depth = 1,
): ScopeBreakdown[] {
  const buckets = new Map<string, ScopeBreakdown>();
  for (const group of dataset.groups) {
    if (group.depth !== depth) continue;
    const org = dataset.organizationById.get(group.organizationId);
    buckets.set(group.id, {
      id: group.id,
      key: group.id,
      label: group.name,
      parentLabel: org?.name ?? null,
      total: 0,
      enabled: 0,
      rate: 0,
      unscanned: 0,
      delta: null,
    });
  }
  accumulate(view, buckets, (repoId) => {
    const repo = dataset.repositoryById.get(repoId);
    if (!repo) return undefined;
    const ancestors = dataset.groupAncestorsById.get(repo.groupId) ?? [];
    return ancestors[depth];
  });
  return finalise(buckets);
}

function accumulate(
  view: FilteredView,
  buckets: Map<string, ScopeBreakdown>,
  keyOf: (repositoryId: string) => string | undefined,
): void {
  for (const repo of view.scopeRepositories) {
    const bucket = buckets.get(keyOf(repo.id) ?? "");
    if (!bucket) continue;
    const summary = view.summaryByRepositoryId.get(repo.id);
    bucket.total += 1;
    if (summary && summary.latestScanOutcome !== "ok") bucket.unscanned += 1;
  }
  for (const repo of view.repositories) {
    const bucket = buckets.get(keyOf(repo.id) ?? "");
    if (!bucket) continue;
    const summary = view.summaryByRepositoryId.get(repo.id);
    if (summary && ENABLED_STAGES.has(summary.stage)) bucket.enabled += 1;
  }
}

function finalise(buckets: Map<string, ScopeBreakdown>): ScopeBreakdown[] {
  return [...buckets.values()]
    .filter((bucket) => bucket.total > 0)
    .map((bucket) => ({ ...bucket, rate: bucket.enabled / bucket.total }))
    .sort((a, b) => b.rate - a.rate || b.total - a.total);
}

// ---------------------------------------------------------------------------
// Evidence mixes
// ---------------------------------------------------------------------------

export interface MixEntry<K extends string> {
  key: K;
  /** Repositories with at least one current artifact of this kind. */
  repositories: number;
  /** Artifacts of this kind currently present. */
  artifacts: number;
}

export interface EvidenceMix {
  families: MixEntry<ToolFamily>[];
  categories: MixEntry<EvidenceCategory>[];
  confidence: MixEntry<Confidence>[];
  /** Repositories running more than one tool family right now. */
  multiFamilyRepositories: number;
  /** Total current enablement artifacts in scope. */
  totalArtifacts: number;
}

export function computeEvidenceMix(view: FilteredView): EvidenceMix {
  const familyRepos = emptyRecord(TOOL_FAMILIES);
  const familyArtifacts = emptyRecord(TOOL_FAMILIES);
  const categoryRepos = emptyRecord(EVIDENCE_CATEGORIES);
  const categoryArtifacts = emptyRecord(EVIDENCE_CATEGORIES);
  const confidenceRepos = emptyRecord(CONFIDENCE_LEVELS);
  const confidenceArtifacts = emptyRecord(CONFIDENCE_LEVELS);
  let multiFamilyRepositories = 0;
  let totalArtifacts = 0;

  for (const repo of view.repositories) {
    const states = view.artifactStatesByRepositoryId.get(repo.id) ?? [];
    const seenFamilies = new Set<ToolFamily>();
    const seenCategories = new Set<EvidenceCategory>();
    const seenConfidence = new Set<Confidence>();

    for (const state of states) {
      if (!state.present || !isEnablementSignature(state.signatureId)) continue;
      const signature = SIGNATURE_BY_ID.get(state.signatureId);
      if (!signature) continue;
      totalArtifacts += 1;
      familyArtifacts[signature.toolFamily] += 1;
      categoryArtifacts[signature.evidenceCategory] += 1;
      confidenceArtifacts[signature.confidence] += 1;
      seenFamilies.add(signature.toolFamily);
      seenCategories.add(signature.evidenceCategory);
      seenConfidence.add(signature.confidence);
    }

    for (const family of seenFamilies) familyRepos[family] += 1;
    for (const category of seenCategories) categoryRepos[category] += 1;
    for (const confidence of seenConfidence) confidenceRepos[confidence] += 1;
    if (seenFamilies.size > 1) multiFamilyRepositories += 1;
  }

  return {
    // Attributed families ranked by size; `unattributed` is pinned last because
    // it is a different kind of claim, not a bigger version of the same one.
    families: TOOL_FAMILIES.map((key) => ({
      key,
      repositories: familyRepos[key],
      artifacts: familyArtifacts[key],
    })).sort((a, b) => {
      if (a.key === "unattributed") return 1;
      if (b.key === "unattributed") return -1;
      return b.repositories - a.repositories;
    }),
    categories: EVIDENCE_CATEGORIES.map((key) => ({
      key,
      repositories: categoryRepos[key],
      artifacts: categoryArtifacts[key],
    })).sort((a, b) => b.repositories - a.repositories),
    confidence: CONFIDENCE_LEVELS.map((key) => ({
      key,
      repositories: confidenceRepos[key],
      artifacts: confidenceArtifacts[key],
    })),
    multiFamilyRepositories,
    totalArtifacts,
  };
}

// ---------------------------------------------------------------------------
// Scan health
// ---------------------------------------------------------------------------

export interface ScanHealth {
  latestRunDate: string;
  latestRunId: string;
  attempted: number;
  ok: number;
  partial: number;
  failed: number;
  skipped: number;
  coverage: number;
  degradedRuns: number;
  failureReasons: Array<{ reason: ScanFailureReason; count: number }>;
  /** Coverage per week across the whole estate. */
  coverageSeries: Array<{ date: string; coverage: number; failed: number; partial: number }>;
}

export function computeScanHealth(dataset: IndexedDataset): ScanHealth {
  const latest = dataset.scanRuns[dataset.scanRuns.length - 1];
  const reasons = new Map<ScanFailureReason, number>();
  if (latest) {
    for (const target of dataset.scanTargets) {
      if (target.scanRunId !== latest.id || target.failureReason === null) continue;
      reasons.set(target.failureReason, (reasons.get(target.failureReason) ?? 0) + 1);
    }
  }

  return {
    latestRunDate: latest?.startedAt ?? dataset.generatedAt,
    latestRunId: latest?.id ?? "",
    attempted: latest?.attempted ?? 0,
    ok: latest?.ok ?? 0,
    partial: latest?.partial ?? 0,
    failed: latest?.failed ?? 0,
    skipped: latest?.skipped ?? 0,
    coverage: latest && latest.attempted > 0 ? (latest.ok + latest.partial) / latest.attempted : 0,
    degradedRuns: dataset.scanRuns.filter((run) => run.status === "degraded").length,
    failureReasons: [...reasons.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count),
    coverageSeries: dataset.scanRuns.map((run) => ({
      date: run.startedAt,
      coverage: run.attempted === 0 ? 0 : (run.ok + run.partial) / run.attempted,
      failed: run.failed,
      partial: run.partial,
    })),
  };
}

// ---------------------------------------------------------------------------
// Signature usage
// ---------------------------------------------------------------------------

export interface SignatureUsage {
  signatureId: string;
  /** Repositories where this signature currently matches. */
  current: number;
  /** Repositories where it matched and no longer does. */
  removed: number;
}

/** How much work each catalogue entry is actually doing, within current scope. */
export function computeSignatureUsage(view: FilteredView): Map<string, SignatureUsage> {
  const usage = new Map<string, SignatureUsage>();

  for (const repo of view.repositories) {
    for (const state of view.artifactStatesByRepositoryId.get(repo.id) ?? []) {
      let entry = usage.get(state.signatureId);
      if (!entry) {
        entry = { signatureId: state.signatureId, current: 0, removed: 0 };
        usage.set(state.signatureId, entry);
      }
      if (state.present) entry.current += 1;
      else entry.removed += 1;
    }
  }

  return usage;
}

// ---------------------------------------------------------------------------
// Cohorts
// ---------------------------------------------------------------------------

export interface Cohort {
  /** Quarter label, e.g. "2026 Q1". */
  key: string;
  /** Repositories whose first artifact was observed in that quarter. */
  size: number;
  byStage: Record<AdoptionStage, number>;
  /** Share of the cohort that has since removed every artifact. */
  lapseRate: number;
  /** Share of the cohort now classed as embedded. */
  embeddedRate: number;
}

/**
 * Groups repositories by the quarter they first showed evidence, then reports
 * where each cohort stands today.
 *
 * This is the closest thing we have to a durability measure: if the repositories
 * that started nine months ago look the same as the ones that started last
 * month, nothing is deepening — teams are just adding a file and moving on.
 */
export function computeCohorts(view: FilteredView): Cohort[] {
  const buckets = new Map<string, { size: number; byStage: Record<AdoptionStage, number> }>();

  for (const repo of view.repositories) {
    const summary = view.summaryByRepositoryId.get(repo.id);
    if (!summary?.firstEnabledAt) continue;
    const key = quarterOf(summary.firstEnabledAt);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { size: 0, byStage: emptyRecord(ADOPTION_STAGES) };
      buckets.set(key, bucket);
    }
    bucket.size += 1;
    bucket.byStage[summary.stage] += 1;
  }

  return [...buckets.entries()]
    .map(([key, bucket]) => ({
      key,
      size: bucket.size,
      byStage: bucket.byStage,
      lapseRate: bucket.size === 0 ? 0 : bucket.byStage.lapsed / bucket.size,
      embeddedRate: bucket.size === 0 ? 0 : bucket.byStage.embedded / bucket.size,
    }))
    .sort((a, b) => a.key.localeCompare(b.key));
}

function quarterOf(iso: string): string {
  const year = iso.slice(0, 4);
  const month = Number(iso.slice(5, 7));
  return `${year} Q${Math.floor((month - 1) / 3) + 1}`;
}

// ---------------------------------------------------------------------------

function emptyRecord<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
}
