import { isBefore } from "../dates";
import { hashString, makeRng, type Rng } from "../rng";
import { CATALOG_VERSION } from "../signatures";
import {
  SCAN_TARGET_RETENTION_RUNS,
  type Repository,
  type ScanFailureReason,
  type ScanOutcome,
  type ScanRun,
  type ScanTarget,
} from "../types";
import type { RepoProfile } from "./estate";

/**
 * Scan coverage is the honesty valve of the whole product. A dashboard that
 * reports 31% adoption while quietly failing to read 6% of the estate is lying
 * by omission, so every run records what it could not reach and why.
 */

export interface ScanOptions {
  seed: number;
  runDates: string[];
}

export interface ScanResult {
  scanRuns: ScanRun[];
  scanTargets: ScanTarget[];
}

/** Runs where something went wrong at the platform level, not the repo level. */
const DEGRADED_RUNS: ReadonlyMap<number, string> = new Map([
  [11, "GitLab API rate limit reduced during a platform incident; 14% of targets deferred."],
  [29, "Scanner job evicted twice; the sweep completed on retry with a shortened tree-walk budget."],
  [44, "Group access token rotation window — several groups were unreadable for the duration."],
]);

export function generateScans(
  repositories: Repository[],
  profiles: Map<string, RepoProfile>,
  options: ScanOptions,
): ScanResult {
  const scanRuns: ScanRun[] = [];
  const scanTargets: ScanTarget[] = [];
  const lastWeek = options.runDates.length - 1;
  const retentionFrom = Math.max(0, options.runDates.length - SCAN_TARGET_RETENTION_RUNS);

  options.runDates.forEach((startedAt, week) => {
    const runRng = makeRng(hashString(`scan-${week}`) ^ options.seed);
    const degradedReason = DEGRADED_RUNS.get(week) ?? null;
    const runId = `scan.${week}`;

    let attempted = 0;
    let ok = 0;
    let partial = 0;
    let failed = 0;
    let skipped = 0;

    for (const repo of repositories) {
      // A repository is only a target once it exists.
      if (isBefore(startedAt, repo.createdAt)) continue;
      attempted += 1;

      const profile = profiles.get(repo.id);
      const outcome = rollOutcome(runRng, repo, profile, degradedReason !== null);

      if (outcome.outcome === "ok") ok += 1;
      else if (outcome.outcome === "partial") partial += 1;
      else if (outcome.outcome === "failed") failed += 1;
      else skipped += 1;

      if (week >= retentionFrom) {
        scanTargets.push({
          scanRunId: runId,
          repositoryId: repo.id,
          outcome: outcome.outcome,
          failureReason: outcome.failureReason,
        });
      }
    }

    scanRuns.push({
      id: runId,
      week,
      startedAt,
      // Later runs cover more repositories and a larger catalog.
      durationSeconds: Math.round(
        1500 + week * 18 + attempted * 0.9 + (degradedReason ? 2600 : 0) + runRng.int(-160, 240),
      ),
      catalogVersion: catalogVersionForWeek(week, lastWeek),
      attempted,
      ok,
      partial,
      failed,
      skipped,
      status: degradedReason ? "degraded" : "complete",
      degradedReason,
    });
  });

  return { scanRuns, scanTargets };
}

interface OutcomeRoll {
  outcome: ScanOutcome;
  failureReason: ScanFailureReason | null;
}

function rollOutcome(
  rng: Rng,
  repo: Repository,
  profile: RepoProfile | undefined,
  degraded: boolean,
): OutcomeRoll {
  // Deterministic, structural failures first — these repeat every single run,
  // which is exactly why coverage never reaches 100%.
  if (repo.emptyRepo) {
    return { outcome: "skipped", failureReason: "empty_repository" };
  }
  if (repo.defaultBranch === null) {
    return { outcome: "failed", failureReason: "no_default_branch" };
  }
  if (profile?.persistentScanFailure) {
    return { outcome: "failed", failureReason: "permission_denied" };
  }

  // Transient failures, amplified on degraded runs.
  const failureChance = degraded ? 0.052 : 0.012;
  if (rng.bool(failureChance)) {
    return {
      outcome: "failed",
      failureReason: rng.weighted<ScanFailureReason>([
        ["rate_limited", degraded ? 46 : 20],
        ["timeout", 24],
        ["permission_denied", 16],
        ["repository_too_large", 10],
        ["no_default_branch", 4],
      ]),
    };
  }

  // Partial coverage: the tree walk succeeded but blob reads were incomplete, so
  // content-based signatures (hooks, IDE keys, CI jobs) could not be evaluated.
  const partialChance = degraded ? 0.06 : 0.021;
  if (rng.bool(partialChance)) {
    return {
      outcome: "partial",
      failureReason: rng.weighted<ScanFailureReason>([
        ["tree_truncated", 44],
        ["rate_limited", 32],
        ["repository_too_large", 24],
      ]),
    };
  }

  return { outcome: "ok", failureReason: null };
}

/** The catalog grew over the year; older runs used fewer signatures. */
function catalogVersionForWeek(week: number, lastWeek: number): string {
  const fraction = lastWeek === 0 ? 1 : week / lastWeek;
  if (fraction < 0.18) return "2026.01.0";
  if (fraction < 0.34) return "2026.02.0";
  if (fraction < 0.5) return "2026.03.0";
  if (fraction < 0.66) return "2026.04.0";
  if (fraction < 0.82) return "2026.05.0";
  if (fraction < 0.95) return "2026.06.0";
  return CATALOG_VERSION;
}
