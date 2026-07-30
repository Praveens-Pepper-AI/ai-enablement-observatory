import { daysBetween } from "./dates";
import { SIGNATURE_BY_ID, isEnablementSignature } from "./signatures";
import type {
  AdoptionStage,
  ArtifactObservation,
  ArtifactState,
  Confidence,
  EvidenceCategory,
  Repository,
  RepositorySummary,
  ScanTarget,
  ToolFamily,
} from "./types";

/**
 * Folds the append-only observation log into current artifact state, then into
 * one summary row per repository.
 *
 * Kept separate from the generator on purpose: when a real GitLab connector
 * eventually replaces the generator, this file is the part that stays.
 */

export function foldObservations(observations: ArtifactObservation[]): ArtifactState[] {
  const byKey = new Map<string, ArtifactState>();

  // Observations arrive sorted by date; process in order so the last write wins.
  for (const obs of observations) {
    const key = `${obs.repositoryId}::${obs.signatureId}`;
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, {
        repositoryId: obs.repositoryId,
        signatureId: obs.signatureId,
        firstSeenAt: obs.observedAt,
        lastSeenAt: obs.observedAt,
        present: obs.change !== "removed",
        removedAt: obs.change === "removed" ? obs.observedAt : null,
        revisionCount: obs.change === "updated" ? 1 : 0,
        path: obs.path,
        latestCommitSha: obs.commitSha,
        latestCommitDate: obs.commitDate,
        sizeBytes: obs.sizeBytes,
      });
      continue;
    }

    existing.lastSeenAt = obs.observedAt;
    existing.latestCommitSha = obs.commitSha;
    existing.latestCommitDate = obs.commitDate;
    if (obs.change === "updated") {
      existing.revisionCount += 1;
      existing.present = true;
      existing.removedAt = null;
      existing.sizeBytes = obs.sizeBytes;
    } else if (obs.change === "removed") {
      existing.present = false;
      existing.removedAt = obs.observedAt;
      existing.sizeBytes = null;
    } else if (obs.change === "added") {
      // Re-added after a removal: keep the original first-seen date, clear the
      // removal, and treat the re-add as a revision so churn stays visible.
      if (!existing.present) existing.revisionCount += 1;
      existing.present = true;
      existing.removedAt = null;
      existing.sizeBytes = obs.sizeBytes;
    }
  }

  return [...byKey.values()];
}

/** Exported so any point-in-time reconstruction ranks confidence the same way. */
export const CONFIDENCE_RANK: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };

/** Categories that indicate a tool has been wired into a workflow, not just tried. */
const DEEP_CATEGORIES: ReadonlySet<EvidenceCategory> = new Set([
  "agent_config",
  "custom_commands",
  "ci_integration",
  "mcp_config",
]);

export interface StageInput {
  currentFamilies: Set<ToolFamily>;
  currentCategories: Set<EvidenceCategory>;
  currentCount: number;
  everCount: number;
  bestConfidence: Confidence | null;
  totalRevisions: number;
}

/**
 * Repository adoption stage.
 *
 * Read this as "how deeply is the tooling configured here", never as "how much
 * do these developers use AI". The inputs are files and their revision history;
 * nothing else is available from a repository scan.
 */
export function deriveStage(input: StageInput): AdoptionStage {
  if (input.everCount === 0) return "none";
  if (input.currentCount === 0) return "lapsed";

  const hasDeepCategory = [...input.currentCategories].some((c) => DEEP_CATEGORIES.has(c));

  // Embedded means the tooling is load-bearing: breadth or depth of configuration,
  // several artifacts, and a revision history showing it is maintained.
  if (
    (input.currentFamilies.size >= 2 || hasDeepCategory) &&
    input.currentCount >= 3 &&
    input.totalRevisions >= 2
  ) {
    return "embedded";
  }

  // Active means at least one unambiguous artifact that somebody has come back to.
  if (input.bestConfidence === "high" && (input.totalRevisions >= 1 || input.currentCount >= 2)) {
    return "active";
  }

  return "experimenting";
}

export interface SummaryInput {
  repositories: Repository[];
  artifactStates: ArtifactState[];
  /** Scan targets for the most recent run only. */
  latestScanTargets: ScanTarget[];
  today: string;
}

export function computeSummaries(input: SummaryInput): RepositorySummary[] {
  const statesByRepo = new Map<string, ArtifactState[]>();
  for (const state of input.artifactStates) {
    const list = statesByRepo.get(state.repositoryId);
    if (list) list.push(state);
    else statesByRepo.set(state.repositoryId, [state]);
  }

  const latestByRepo = new Map<string, ScanTarget>();
  for (const target of input.latestScanTargets) latestByRepo.set(target.repositoryId, target);

  return input.repositories.map((repo) => {
    const states = statesByRepo.get(repo.id) ?? [];
    const enablement = states.filter((s) => isEnablementSignature(s.signatureId));

    const currentFamilies = new Set<ToolFamily>();
    const everFamilies = new Set<ToolFamily>();
    const currentCategories = new Set<EvidenceCategory>();
    let bestConfidence: Confidence | null = null;
    let currentCount = 0;
    let removedCount = 0;
    let totalRevisions = 0;
    let firstEnabledAt: string | null = null;
    let lastEvidenceAt: string | null = null;

    for (const state of enablement) {
      const signature = SIGNATURE_BY_ID.get(state.signatureId);
      if (!signature) continue;
      everFamilies.add(signature.toolFamily);
      totalRevisions += state.revisionCount;

      if (firstEnabledAt === null || state.firstSeenAt < firstEnabledAt) {
        firstEnabledAt = state.firstSeenAt;
      }
      if (lastEvidenceAt === null || state.lastSeenAt > lastEvidenceAt) {
        lastEvidenceAt = state.lastSeenAt;
      }

      if (state.present) {
        currentCount += 1;
        currentFamilies.add(signature.toolFamily);
        currentCategories.add(signature.evidenceCategory);
        if (
          bestConfidence === null ||
          CONFIDENCE_RANK[signature.confidence] > CONFIDENCE_RANK[bestConfidence]
        ) {
          bestConfidence = signature.confidence;
        }
      } else {
        removedCount += 1;
      }
    }

    const stage = deriveStage({
      currentFamilies,
      currentCategories,
      currentCount,
      everCount: enablement.length,
      bestConfidence,
      totalRevisions,
    });

    const latest = latestByRepo.get(repo.id);

    return {
      repositoryId: repo.id,
      stage,
      currentToolFamilies: [...currentFamilies].sort(),
      everToolFamilies: [...everFamilies].sort(),
      currentEvidenceCategories: [...currentCategories].sort(),
      bestConfidence,
      currentArtifactCount: currentCount,
      removedArtifactCount: removedCount,
      firstEnabledAt,
      lastEvidenceAt,
      latestScanOutcome: latest?.outcome ?? "skipped",
      latestScanFailureReason: latest?.failureReason ?? null,
      daysSinceActivity: daysBetween(repo.lastActivityAt, input.today),
    };
  });
}
