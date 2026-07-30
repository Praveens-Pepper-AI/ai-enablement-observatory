import { buildDataset } from "./generate";
import type {
  ArtifactObservation,
  ArtifactState,
  Dataset,
  Group,
  Organization,
  OwnershipRecord,
  Repository,
  RepositorySummary,
  ScanTarget,
} from "./types";

/**
 * The dataset is built once per process and reused. Generation costs a few tens
 * of milliseconds; recomputing it on every request would be the single slowest
 * thing in the app.
 */

export interface IndexedDataset extends Dataset {
  repositoryById: Map<string, Repository>;
  summaryByRepositoryId: Map<string, RepositorySummary>;
  ownershipByRepositoryId: Map<string, OwnershipRecord>;
  groupById: Map<string, Group>;
  organizationById: Map<string, Organization>;
  /** Every ancestor group id for a repository's group, nearest last. */
  groupAncestorsById: Map<string, string[]>;
  artifactStatesByRepositoryId: Map<string, ArtifactState[]>;
  observationsByRepositoryId: Map<string, ArtifactObservation[]>;
  scanTargetsByRepositoryId: Map<string, ScanTarget[]>;
  /** Sorted, de-duplicated language list for the language facet. */
  languages: string[];
  teams: string[];
}

let cached: IndexedDataset | null = null;

export function getDataset(): IndexedDataset {
  if (cached) return cached;
  cached = indexDataset(buildDataset());
  return cached;
}

export function indexDataset(dataset: Dataset): IndexedDataset {
  const groupById = new Map(dataset.groups.map((g) => [g.id, g]));

  const groupAncestorsById = new Map<string, string[]>();
  for (const group of dataset.groups) {
    const chain: string[] = [];
    let cursor: Group | undefined = group;
    while (cursor) {
      chain.unshift(cursor.id);
      cursor = cursor.parentId ? groupById.get(cursor.parentId) : undefined;
    }
    groupAncestorsById.set(group.id, chain);
  }

  const artifactStatesByRepositoryId = groupBy(dataset.artifactStates, (s) => s.repositoryId);
  const observationsByRepositoryId = groupBy(dataset.observations, (o) => o.repositoryId);
  const scanTargetsByRepositoryId = groupBy(dataset.scanTargets, (t) => t.repositoryId);

  const languageSet = new Set<string>();
  for (const repo of dataset.repositories) {
    for (const entry of repo.languages) languageSet.add(entry.language);
  }

  const teamSet = new Set<string>();
  for (const record of dataset.ownership) {
    if (record.teamName) teamSet.add(record.teamName);
  }

  return {
    ...dataset,
    repositoryById: new Map(dataset.repositories.map((r) => [r.id, r])),
    summaryByRepositoryId: new Map(dataset.summaries.map((s) => [s.repositoryId, s])),
    ownershipByRepositoryId: new Map(dataset.ownership.map((o) => [o.repositoryId, o])),
    groupById,
    organizationById: new Map(dataset.organizations.map((o) => [o.id, o])),
    groupAncestorsById,
    artifactStatesByRepositoryId,
    observationsByRepositoryId,
    scanTargetsByRepositoryId,
    languages: [...languageSet].sort((a, b) => a.localeCompare(b)),
    teams: [...teamSet].sort((a, b) => a.localeCompare(b)),
  };
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  return map;
}
