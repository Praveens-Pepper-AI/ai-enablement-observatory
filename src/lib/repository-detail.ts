import type { IndexedDataset } from "./dataset";
import { isOnOrBefore } from "./dates";
import type { FilteredView } from "./filters";
import { SIGNATURE_BY_ID, isEnablementSignature } from "./signatures";
import type {
  ArtifactObservation,
  ArtifactState,
  Group,
  Organization,
  OwnershipRecord,
  Repository,
  RepositorySummary,
  ScanRun,
  ScanTarget,
  Signature,
} from "./types";

/** Everything the evidence drawer shows for one repository. */

export interface ArtifactEvidence {
  state: ArtifactState;
  signature: Signature;
  /** Full observation log for this artifact, oldest first. */
  observations: ArtifactObservation[];
  /** True for signals deliberately excluded from the enablement rate. */
  contextual: boolean;
}

export interface RepositoryDetail {
  repository: Repository;
  summary: RepositorySummary;
  ownership: OwnershipRecord | undefined;
  group: Group | undefined;
  organization: Organization | undefined;
  /** Group chain from top-level down to the repository's own group. */
  groupChain: Group[];
  artifacts: ArtifactEvidence[];
  /** Recent scan outcomes, newest first. Only recent runs retain detail. */
  scanHistory: Array<{ run: ScanRun; target: ScanTarget }>;
}

export function getRepositoryDetail(
  dataset: IndexedDataset,
  view: FilteredView,
  repositoryId: string,
): RepositoryDetail | null {
  const repository = dataset.repositoryById.get(repositoryId);
  const summary = view.summaryByRepositoryId.get(repositoryId);
  if (!repository || !summary) return null;

  const states = view.artifactStatesByRepositoryId.get(repositoryId) ?? [];
  const allObservations = dataset.observationsByRepositoryId.get(repositoryId) ?? [];

  const artifacts: ArtifactEvidence[] = states
    .map((state) => {
      const signature = SIGNATURE_BY_ID.get(state.signatureId);
      if (!signature) return null;
      return {
        state,
        signature,
        observations: allObservations.filter(
          (obs) =>
            obs.signatureId === state.signatureId && isOnOrBefore(obs.observedAt, view.asOf),
        ),
        contextual: !isEnablementSignature(state.signatureId),
      } satisfies ArtifactEvidence;
    })
    .filter((entry): entry is ArtifactEvidence => entry !== null)
    // Present artifacts first, then by tool family, then by strength.
    .sort((a, b) => {
      if (a.contextual !== b.contextual) return a.contextual ? 1 : -1;
      if (a.state.present !== b.state.present) return a.state.present ? -1 : 1;
      if (a.signature.toolFamily !== b.signature.toolFamily) {
        return a.signature.toolFamily.localeCompare(b.signature.toolFamily);
      }
      return a.signature.name.localeCompare(b.signature.name);
    });

  const runById = new Map(dataset.scanRuns.map((run) => [run.id, run]));
  const scanHistory = (dataset.scanTargetsByRepositoryId.get(repositoryId) ?? [])
    .map((target) => {
      const run = runById.get(target.scanRunId);
      return run ? { run, target } : null;
    })
    .filter((entry): entry is { run: ScanRun; target: ScanTarget } => entry !== null)
    .sort((a, b) => b.run.week - a.run.week);

  const groupChain = (dataset.groupAncestorsById.get(repository.groupId) ?? [])
    .map((id) => dataset.groupById.get(id))
    .filter((group): group is Group => group !== undefined);

  return {
    repository,
    summary,
    ownership: dataset.ownershipByRepositoryId.get(repositoryId),
    group: dataset.groupById.get(repository.groupId),
    organization: dataset.organizationById.get(repository.organizationId),
    groupChain,
    artifacts,
    scanHistory,
  };
}
