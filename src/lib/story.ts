import type { IndexedDataset } from "./dataset";
import { isBefore, isOnOrBefore } from "./dates";
import { CONFIDENCE_RANK, deriveStage } from "./derive";
import type { FilteredView } from "./filters";
import { SIGNATURE_BY_ID, isEnablementSignature } from "./signatures";
import {
  ADOPTION_STAGES,
  SCAN_TARGET_RETENTION_RUNS,
  type AdoptionStage,
  type ArtifactObservation,
  type Confidence,
  type EvidenceCategory,
  type Repository,
  type ToolFamily,
} from "./types";

/**
 * The adoption story: movement between maturity stages, not another level.
 *
 * Everything here answers one question — which repositories changed stage
 * between two sweeps, in which direction, and which ones we simply could not
 * see. Three rules shape the whole file:
 *
 *   1. Stage is never redefined. {@link deriveStage} is the single definition;
 *      this file only replays the observation log to feed it earlier inputs.
 *   2. A repository that did not exist at the start of the period has not
 *      progressed. It arrived, and arrivals are counted separately so growth of
 *      the estate never masquerades as movement inside it.
 *   3. A sweep that could not read a repository produces an *unknown*
 *      transition, never an absence and never a regression. The last known
 *      state is carried forward for continuity — because a failed read is not a
 *      deletion — but the transition across that gap is reported as unknown.
 */

// ---------------------------------------------------------------------------
// Stage reconstruction
// ---------------------------------------------------------------------------

/** Running fold state for one signature in one repository. */
interface RunningArtifact {
  present: boolean;
  revisionCount: number;
}

/**
 * Applies one observation to the running fold.
 *
 * Deliberately mirrors `foldObservations` change-for-change. The two are tested
 * against each other: the reconstructed stage at the final sweep must equal the
 * stage the ordinary fold produces, or this file is quietly telling a different
 * story from the rest of the product.
 */
function applyObservation(
  states: Map<string, RunningArtifact>,
  observation: ArtifactObservation,
): void {
  if (!isEnablementSignature(observation.signatureId)) return;
  if (!SIGNATURE_BY_ID.has(observation.signatureId)) return;

  const existing = states.get(observation.signatureId);
  if (!existing) {
    states.set(observation.signatureId, {
      present: observation.change !== "removed",
      revisionCount: observation.change === "updated" ? 1 : 0,
    });
    return;
  }

  if (observation.change === "updated") {
    existing.revisionCount += 1;
    existing.present = true;
  } else if (observation.change === "removed") {
    existing.present = false;
  } else if (observation.change === "added") {
    // Re-added after a removal counts as a revision, so churn stays visible.
    if (!existing.present) existing.revisionCount += 1;
    existing.present = true;
  }
}

/** Feeds the running fold into the shared stage definition. */
function stageFromRunning(states: Map<string, RunningArtifact>): AdoptionStage {
  const currentFamilies = new Set<ToolFamily>();
  const currentCategories = new Set<EvidenceCategory>();
  let bestConfidence: Confidence | null = null;
  let currentCount = 0;
  let totalRevisions = 0;

  for (const [signatureId, state] of states) {
    const signature = SIGNATURE_BY_ID.get(signatureId);
    if (!signature) continue;
    totalRevisions += state.revisionCount;
    if (!state.present) continue;
    currentCount += 1;
    currentFamilies.add(signature.toolFamily);
    currentCategories.add(signature.evidenceCategory);
    if (
      bestConfidence === null ||
      CONFIDENCE_RANK[signature.confidence] > CONFIDENCE_RANK[bestConfidence]
    ) {
      bestConfidence = signature.confidence;
    }
  }

  return deriveStage({
    currentFamilies,
    currentCategories,
    currentCount,
    everCount: states.size,
    bestConfidence,
    totalRevisions,
  });
}

export interface TimelineSweep {
  /** Index of the scan run within the full twelve-month window. */
  week: number;
  date: string;
  runId: string;
}

export interface StageTimeline {
  /** Sweeps up to and including the view's as-of date, in order. */
  sweeps: TimelineSweep[];
  /**
   * Stage at each sweep, index-aligned to {@link sweeps}. `null` for sweeps that
   * ran before the repository existed — an estate that grows is not an estate
   * that regressed.
   */
  stageByRepositoryId: Map<string, Array<AdoptionStage | null>>;
}

/**
 * Replays the observation log sweep by sweep to recover each repository's stage
 * at every point in the window.
 *
 * The fold is inherently sequential — week 45's stage cannot be computed without
 * replaying weeks 0 to 45 — so the whole series is built even when only two
 * points are read from it. Cost is one pass over each repository's observations
 * plus one stage computation per sweep on which something actually changed;
 * unchanged sweeps carry the previous stage forward rather than recomputing it.
 */
export function reconstructStageTimeline(
  dataset: IndexedDataset,
  repositories: Repository[],
  asOf: string,
): StageTimeline {
  const sweeps: TimelineSweep[] = dataset.scanRuns
    .filter((run) => isOnOrBefore(run.startedAt, asOf))
    .map((run) => ({ week: run.week, date: run.startedAt, runId: run.id }));

  const stageByRepositoryId = new Map<string, Array<AdoptionStage | null>>();

  for (const repo of repositories) {
    const observations = dataset.observationsByRepositoryId.get(repo.id) ?? [];
    const states = new Map<string, RunningArtifact>();
    const stages: Array<AdoptionStage | null> = new Array(sweeps.length).fill(null);

    let cursor = 0;
    let stage: AdoptionStage | null = null;
    let dirty = true;

    for (let index = 0; index < sweeps.length; index += 1) {
      const sweep = sweeps[index];
      if (!sweep) continue;

      // Observations are emitted on scan-run dates only, and each repository's
      // log is in date order, so this walks each log exactly once.
      while (cursor < observations.length && observations[cursor]?.observedAt === sweep.date) {
        const observation = observations[cursor];
        if (observation) applyObservation(states, observation);
        dirty = true;
        cursor += 1;
      }

      // Before the repository existed there is nothing to report — not "none".
      if (isBefore(sweep.date, repo.createdAt)) continue;

      if (dirty || stage === null) {
        stage = stageFromRunning(states);
        dirty = false;
      }
      stages[index] = stage;
    }

    stageByRepositoryId.set(repo.id, stages);
  }

  return { sweeps, stageByRepositoryId };
}

// ---------------------------------------------------------------------------
// Readability
// ---------------------------------------------------------------------------

/**
 * What we know about our ability to read one repository on one sweep.
 *
 *  readable   — the sweep read it cleanly (`ok`)
 *  unreadable — the sweep failed, was skipped, or read only part of the tree
 *  unrecorded — per-repository scan detail for that sweep is no longer retained
 *
 * `unreadable` and `unrecorded` are different claims and are never merged.
 * The first says we know we could not see it; the second says we no longer know
 * either way. Only the first makes a transition unknown; the second is reported
 * as unverified and counted.
 */
export type Readability = "readable" | "unreadable" | "unrecorded";

export interface ReadabilityLookup {
  at(repositoryId: string, runId: string): Readability;
  /** Run ids for which per-repository detail still exists. */
  retainedRunIds: ReadonlySet<string>;
}

export function buildReadabilityLookup(dataset: IndexedDataset): ReadabilityLookup {
  const retainedRunIds = new Set<string>();
  const outcomeByKey = new Map<string, string>();

  for (const target of dataset.scanTargets) {
    retainedRunIds.add(target.scanRunId);
    outcomeByKey.set(`${target.scanRunId}::${target.repositoryId}`, target.outcome);
  }

  return {
    retainedRunIds,
    at(repositoryId, runId) {
      if (!retainedRunIds.has(runId)) return "unrecorded";
      const outcome = outcomeByKey.get(`${runId}::${repositoryId}`);
      if (outcome === undefined) return "unrecorded";
      // `partial` means the tree walk was truncated: absence of an artifact is
      // not provable, so it is treated exactly like a failure here.
      return outcome === "ok" ? "readable" : "unreadable";
    },
  };
}

// ---------------------------------------------------------------------------
// The comparison period
// ---------------------------------------------------------------------------

/**
 * How far back the default comparison reaches.
 *
 * Tied to the scan-detail retention window on purpose: both endpoints of the
 * default period must be sweeps for which per-repository readability still
 * exists, or every transition would be unverifiable by default.
 */
export const STORY_DEFAULT_SPAN_SWEEPS = SCAN_TARGET_RETENTION_RUNS - 1;

export interface StoryPeriod {
  /** Positions within {@link StageTimeline.sweeps}. */
  startIndex: number;
  endIndex: number;
  startDate: string;
  endDate: string;
  startRunId: string;
  endRunId: string;
  /** Number of sweeps between the two endpoints. */
  spanSweeps: number;
  /** True when the window's `from` filter chose the start, not the default span. */
  fromFilter: boolean;
  /** True when per-repository readability is retained for the start sweep. */
  startReadabilityRetained: boolean;
}

/**
 * Picks the two sweeps to compare.
 *
 * The end is the view's as-of sweep, so a point-in-time view tells its story as
 * at that date. The start is the user's `from` filter when they set one, and
 * otherwise the default span back — never the first sweep of the year, because
 * the readability of a sweep that old is no longer on record and a period whose
 * every transition is unverified is not a story worth telling by default.
 */
export function resolveStoryPeriod(
  dataset: IndexedDataset,
  view: FilteredView,
  timeline: StageTimeline,
): StoryPeriod | null {
  const sweeps = timeline.sweeps;
  if (sweeps.length < 2) return null;

  const endIndex = sweeps.length - 1;
  const fromFilter = view.filters.from !== null;

  let startIndex: number;
  if (fromFilter) {
    const found = sweeps.findIndex((sweep) => isOnOrBefore(view.windowStart, sweep.date));
    startIndex = found === -1 ? endIndex - 1 : Math.min(found, endIndex - 1);
  } else {
    startIndex = Math.max(0, endIndex - STORY_DEFAULT_SPAN_SWEEPS);
  }
  if (startIndex >= endIndex) startIndex = endIndex - 1;

  const start = sweeps[startIndex];
  const end = sweeps[endIndex];
  if (!start || !end) return null;

  const retainedRunIds = new Set(dataset.scanTargets.map((target) => target.scanRunId));

  return {
    startIndex,
    endIndex,
    startDate: start.date,
    endDate: end.date,
    startRunId: start.runId,
    endRunId: end.runId,
    spanSweeps: endIndex - startIndex,
    fromFilter,
    startReadabilityRetained: retainedRunIds.has(start.runId),
  };
}

// ---------------------------------------------------------------------------
// Movement
// ---------------------------------------------------------------------------

export const MOVEMENT_KINDS = [
  "progressed",
  "stalled",
  "regressed",
  "arrived",
  "unknown",
] as const;
export type MovementKind = (typeof MOVEMENT_KINDS)[number];

export const MOVEMENT_KIND_LABEL: Record<MovementKind, string> = {
  progressed: "Progressed",
  stalled: "Stalled",
  regressed: "Regressed",
  arrived: "Newly in scope",
  unknown: "Unknown",
};

/**
 * The configuration ladder used to give a transition a direction.
 *
 * `lapsed` sits *below* `none` deliberately. A repository that removed every
 * artifact it once had is a worse outcome than one that never configured
 * anything: it is evidence of abandonment rather than absence, which is why
 * arriving at `lapsed` from any other state reads as a regression here.
 *
 * The one ordering this would get wrong — `lapsed` improving to `none` — cannot
 * occur: "ever configured" never decreases as time runs forward, so a
 * repository that has lapsed can never return to "no evidence". Asserted in the
 * tests rather than assumed.
 */
export const STAGE_LEVEL: Record<AdoptionStage, number> = {
  lapsed: -1,
  none: 0,
  experimenting: 1,
  active: 2,
  embedded: 3,
};

export interface RepositoryMovement {
  repositoryId: string;
  path: string;
  kind: MovementKind;
  /** Stage at the start sweep. `null` only for arrivals. */
  from: AdoptionStage | null;
  /**
   * Stage at the end sweep. When the end sweep could not read the repository
   * this is the last known stage, carried forward for continuity — the
   * transition itself is reported as unknown, never as this value.
   */
  to: AdoptionStage;
  startReadability: Readability;
  endReadability: Readability;
  /** Steps up or down the ladder. `null` for arrivals and unknown transitions. */
  levelDelta: number | null;
}

function classify(from: AdoptionStage, to: AdoptionStage): MovementKind {
  const delta = STAGE_LEVEL[to] - STAGE_LEVEL[from];
  if (delta > 0) return "progressed";
  if (delta < 0) return "regressed";
  return "stalled";
}

// ---------------------------------------------------------------------------
// Transition matrix
// ---------------------------------------------------------------------------

/**
 * Rows are where a repository stood at the start of the period, columns where
 * it stood at the end. Two pseudo-states carry the honesty:
 *
 *  `unreadable` — as a row, the start sweep could not read it; as a column, the
 *                 end sweep could not. Either way the transition is unknown.
 *  `arrived`    — the repository did not exist at the start sweep, so it has no
 *                 starting stage and cannot have progressed.
 *
 * The five-by-five stage block is therefore exactly the comparable population:
 * repositories that existed at both ends and were readable at both ends.
 */
export const MATRIX_ROWS = [...ADOPTION_STAGES, "unreadable", "arrived"] as const;
export const MATRIX_COLUMNS = [...ADOPTION_STAGES, "unreadable"] as const;
export type MatrixRow = (typeof MATRIX_ROWS)[number];
export type MatrixColumn = (typeof MATRIX_COLUMNS)[number];

export interface TransitionMatrix {
  cells: Record<MatrixRow, Record<MatrixColumn, number>>;
  rowTotals: Record<MatrixRow, number>;
  columnTotals: Record<MatrixColumn, number>;
  /** Every repository counted — equals the matched set. */
  total: number;
  /** Repositories inside the stage block: comparable at both endpoints. */
  comparable: number;
  /** Start and end distribution over the comparable set only, so the delta is clean. */
  netByStage: Record<AdoptionStage, { start: number; end: number; delta: number }>;
}

function emptyMatrix(): TransitionMatrix["cells"] {
  return Object.fromEntries(
    MATRIX_ROWS.map((row) => [
      row,
      Object.fromEntries(MATRIX_COLUMNS.map((column) => [column, 0])),
    ]),
  ) as TransitionMatrix["cells"];
}

export function rowOf(movement: RepositoryMovement): MatrixRow {
  if (movement.kind === "arrived") return "arrived";
  if (movement.startReadability === "unreadable") return "unreadable";
  return movement.from ?? "none";
}

export function columnOf(movement: RepositoryMovement): MatrixColumn {
  return movement.endReadability === "unreadable" ? "unreadable" : movement.to;
}

export function buildTransitionMatrix(movements: RepositoryMovement[]): TransitionMatrix {
  const cells = emptyMatrix();

  for (const movement of movements) {
    const row = cells[rowOf(movement)];
    const column = columnOf(movement);
    row[column] += 1;
  }

  const rowTotals = Object.fromEntries(
    MATRIX_ROWS.map((row) => [
      row,
      MATRIX_COLUMNS.reduce((sum, column) => sum + cells[row][column], 0),
    ]),
  ) as Record<MatrixRow, number>;

  const columnTotals = Object.fromEntries(
    MATRIX_COLUMNS.map((column) => [
      column,
      MATRIX_ROWS.reduce((sum, row) => sum + cells[row][column], 0),
    ]),
  ) as Record<MatrixColumn, number>;

  const netByStage = Object.fromEntries(
    ADOPTION_STAGES.map((stage) => {
      const start = ADOPTION_STAGES.reduce((sum, column) => sum + cells[stage][column], 0);
      const end = ADOPTION_STAGES.reduce((sum, row) => sum + cells[row][stage], 0);
      return [stage, { start, end, delta: end - start }];
    }),
  ) as TransitionMatrix["netByStage"];

  const comparable = ADOPTION_STAGES.reduce(
    (sum, stage) => sum + netByStage[stage].start,
    0,
  );

  return {
    cells,
    rowTotals,
    columnTotals,
    total: movements.length,
    comparable,
    netByStage,
  };
}

// ---------------------------------------------------------------------------
// The story
// ---------------------------------------------------------------------------

export interface AdoptionStory {
  period: StoryPeriod;
  /**
   * The population: repositories passing the repository-level filters only.
   * Every rate on the page divides by this, whatever the evidence facets do.
   */
  inScope: number;
  /** Repositories also passing the evidence facets — the set actually counted. */
  matched: number;
  /** True when an evidence facet is narrowing the counted set below the population. */
  evidenceFacetActive: boolean;
  counts: Record<MovementKind, number>;
  matrix: TransitionMatrix;
  /** Sorted: largest movements first, then by path. */
  movements: RepositoryMovement[];
  /** Arrivals the end sweep could not read — counted, never assumed enabled. */
  arrivedUnreadableNow: number;
  /**
   * Transitions whose start-sweep readability is no longer on record. Counted
   * separately from `unknown`: we are not claiming we could not read them, only
   * that we can no longer prove we could.
   */
  startReadabilityUnrecorded: number;
}

export function computeAdoptionStory(
  dataset: IndexedDataset,
  view: FilteredView,
): AdoptionStory | null {
  const timeline = reconstructStageTimeline(dataset, view.repositories, view.asOf);
  const period = resolveStoryPeriod(dataset, view, timeline);
  if (!period) return null;

  const readability = buildReadabilityLookup(dataset);
  const movements: RepositoryMovement[] = [];
  const counts = Object.fromEntries(MOVEMENT_KINDS.map((kind) => [kind, 0])) as Record<
    MovementKind,
    number
  >;
  let arrivedUnreadableNow = 0;
  let startReadabilityUnrecorded = 0;

  for (const repo of view.repositories) {
    const stages = timeline.stageByRepositoryId.get(repo.id);
    if (!stages) continue;

    const to = stages[period.endIndex];
    // A repository with no stage at the end sweep did not exist then; the filter
    // engine has already excluded those, so this is a guard, not a case.
    if (!to) continue;

    const startReadability = readability.at(repo.id, period.startRunId);
    const endReadability = readability.at(repo.id, period.endRunId);
    const existedAtStart = !isBefore(period.startDate, repo.createdAt);
    const from = existedAtStart ? (stages[period.startIndex] ?? null) : null;

    let kind: MovementKind;
    let levelDelta: number | null = null;

    if (!existedAtStart || from === null) {
      kind = "arrived";
      if (endReadability === "unreadable") arrivedUnreadableNow += 1;
    } else if (startReadability === "unreadable" || endReadability === "unreadable") {
      kind = "unknown";
    } else {
      kind = classify(from, to);
      levelDelta = STAGE_LEVEL[to] - STAGE_LEVEL[from];
      if (startReadability === "unrecorded" || endReadability === "unrecorded") {
        startReadabilityUnrecorded += 1;
      }
    }

    counts[kind] += 1;
    movements.push({
      repositoryId: repo.id,
      path: repo.pathWithNamespace,
      kind,
      from,
      to,
      startReadability,
      endReadability,
      levelDelta,
    });
  }

  movements.sort((a, b) => {
    const magnitude = Math.abs(b.levelDelta ?? 0) - Math.abs(a.levelDelta ?? 0);
    if (magnitude !== 0) return magnitude;
    return a.path.localeCompare(b.path);
  });

  return {
    period,
    inScope: view.scopeRepositories.length,
    matched: view.repositories.length,
    evidenceFacetActive: view.evidenceFacetActive,
    counts,
    matrix: buildTransitionMatrix(movements),
    movements,
    arrivedUnreadableNow,
    startReadabilityUnrecorded,
  };
}
