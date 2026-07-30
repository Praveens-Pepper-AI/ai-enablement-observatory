import type { IndexedDataset } from "./dataset";

/**
 * Facet option lists for the filter bar.
 *
 * Built once on the server and handed to the client bar as plain data. Counts
 * are estate-wide, not filter-scoped: an option whose count changes as you
 * select other options makes the control feel like it is arguing with you.
 */

export interface FacetOption {
  value: string;
  label: string;
  sublabel?: string;
  count: number;
  /** Indentation level for hierarchical lists. */
  depth?: number;
}

export interface FacetOptions {
  organizations: FacetOption[];
  groups: FacetOption[];
  languages: FacetOption[];
  teams: FacetOption[];
  /** Every scan-run date, oldest first — the selectable window boundaries. */
  runDates: string[];
  datasetToday: string;
  totalRepositories: number;
}

export function buildFacetOptions(dataset: IndexedDataset): FacetOptions {
  const repoCountByOrg = new Map<string, number>();
  const repoCountByGroup = new Map<string, number>();
  const repoCountByLanguage = new Map<string, number>();
  const repoCountByTeam = new Map<string, number>();

  for (const repo of dataset.repositories) {
    repoCountByOrg.set(repo.organizationId, (repoCountByOrg.get(repo.organizationId) ?? 0) + 1);

    // A repository counts toward every group above it, so selecting a parent
    // group shows the whole subtree's size.
    for (const groupId of dataset.groupAncestorsById.get(repo.groupId) ?? []) {
      repoCountByGroup.set(groupId, (repoCountByGroup.get(groupId) ?? 0) + 1);
    }

    for (const entry of repo.languages) {
      repoCountByLanguage.set(entry.language, (repoCountByLanguage.get(entry.language) ?? 0) + 1);
    }

    const team = dataset.ownershipByRepositoryId.get(repo.id)?.teamName;
    if (team) repoCountByTeam.set(team, (repoCountByTeam.get(team) ?? 0) + 1);
  }

  const organizations: FacetOption[] = dataset.organizations
    .map((org) => ({
      value: org.id,
      label: org.name,
      sublabel: org.division,
      count: repoCountByOrg.get(org.id) ?? 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Depth-ordered, parent-before-child, so the list reads as a tree.
  const groups: FacetOption[] = [];
  const byParent = new Map<string | null, typeof dataset.groups>();
  for (const group of dataset.groups) {
    const key = group.parentId;
    const list = byParent.get(key);
    if (list) list.push(group);
    else byParent.set(key, [group]);
  }
  const walk = (parentId: string | null): void => {
    const children = [...(byParent.get(parentId) ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const group of children) {
      groups.push({
        value: group.id,
        label: group.name,
        sublabel: group.fullPath,
        count: repoCountByGroup.get(group.id) ?? 0,
        depth: group.depth,
      });
      walk(group.id);
    }
  };
  walk(null);

  return {
    organizations,
    groups,
    languages: [...repoCountByLanguage.entries()]
      .map(([language, count]) => ({ value: language, label: language, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    teams: [...repoCountByTeam.entries()]
      .map(([team, count]) => ({ value: team, label: team, count }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    runDates: dataset.scanRuns.map((run) => run.startedAt),
    datasetToday: dataset.generatedAt,
    totalRepositories: dataset.repositories.length,
  };
}
