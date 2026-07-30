import { addDays, daysBetween } from "../dates";
import { hashString, makeRng, type Rng } from "../rng";
import {
  ORG_SEEDS,
  REPO_NOUNS,
  STACK_LANGUAGES,
  TEAM_NAMES,
  TOPIC_POOL,
  type StackProfile,
} from "../taxonomy";
import type {
  Group,
  Organization,
  OwnershipRecord,
  Repository,
  RepoVisibility,
} from "../types";

export interface EstateOptions {
  seed: number;
  /** The dataset's reference "today". */
  today: string;
  /** Approximate repository count across the whole estate. */
  repositoryCount: number;
}

export interface Estate {
  organizations: Organization[];
  groups: Group[];
  repositories: Repository[];
  ownership: OwnershipRecord[];
  /** Generation-time context the evidence stage needs, keyed by repository id. */
  profiles: Map<string, RepoProfile>;
}

/** Internal generation context — never leaves the generator. */
export interface RepoProfile {
  stack: StackProfile;
  /** Product of org and subgroup propensity, before per-repo modifiers. */
  groupPropensity: number;
  /** Final 0–~1.4 likelihood weight that this repository gets configured. */
  score: number;
  /** How far a team takes it once they start: 1 = one file, 4 = fully wired. */
  depth: number;
  /** Repositories with a locked-down token consistently fail to scan. */
  persistentScanFailure: boolean;
}

export function generateEstate(options: EstateOptions): Estate {
  const rng = makeRng(options.seed);
  const organizations: Organization[] = [];
  const groups: Group[] = [];
  const repositories: Repository[] = [];
  const ownership: OwnershipRecord[] = [];
  const profiles = new Map<string, RepoProfile>();

  const totalWeight = ORG_SEEDS.reduce((sum, org) => sum + org.weight, 0);
  let projectId = 4100;

  for (const orgSeed of ORG_SEEDS) {
    const organization: Organization = {
      id: `org.${orgSeed.path}`,
      name: orgSeed.name,
      path: orgSeed.path,
      division: orgSeed.division,
    };
    organizations.push(organization);

    const rootGroup: Group = {
      id: `grp.${orgSeed.path}`,
      organizationId: organization.id,
      parentId: null,
      name: orgSeed.name,
      fullPath: orgSeed.path,
      depth: 0,
    };
    groups.push(rootGroup);

    const orgRepoTarget = Math.round(
      (orgSeed.weight / totalWeight) * options.repositoryCount,
    );

    // Collect the leaf groups that will actually hold repositories.
    const leaves: Array<{ group: Group; propensity: number; stack: StackProfile }> = [];

    for (const subSeed of orgSeed.subgroups) {
      const subGroup: Group = {
        id: `grp.${orgSeed.path}.${subSeed.name}`,
        organizationId: organization.id,
        parentId: rootGroup.id,
        name: subSeed.name,
        fullPath: `${orgSeed.path}/${subSeed.name}`,
        depth: 1,
      };
      groups.push(subGroup);

      const subPropensity = orgSeed.propensity * subSeed.propensity;

      if (subSeed.children && subSeed.children.length > 0) {
        for (const childName of subSeed.children) {
          const childGroup: Group = {
            id: `${subGroup.id}.${childName}`,
            organizationId: organization.id,
            parentId: subGroup.id,
            name: childName,
            fullPath: `${subGroup.fullPath}/${childName}`,
            depth: 2,
          };
          groups.push(childGroup);
          // Sibling teams drift apart — one team adopts, the next does not.
          leaves.push({
            group: childGroup,
            propensity: subPropensity * rng.float(0.55, 1.45),
            stack: subSeed.stack,
          });
        }
        // The parent subgroup keeps a few shared repositories of its own.
        leaves.push({ group: subGroup, propensity: subPropensity * 0.9, stack: subSeed.stack });
      } else {
        leaves.push({ group: subGroup, propensity: subPropensity, stack: subSeed.stack });
      }
    }

    // Distribute the org's repositories across leaves with a Zipf-ish skew:
    // a couple of leaf groups own most of the estate.
    const leafWeights = leaves.map((_, index) => 1 / Math.pow(index + 1, 0.45));
    const leafWeightTotal = leafWeights.reduce((a, b) => a + b, 0);

    leaves.forEach((leaf, index) => {
      const share = (leafWeights[index] ?? 1) / leafWeightTotal;
      const count = Math.max(2, Math.round(orgRepoTarget * share));
      const nameRng = makeRng(hashString(leaf.group.fullPath) ^ options.seed);
      const usedNames = new Set<string>();

      for (let i = 0; i < count; i += 1) {
        projectId += rng.int(1, 4);
        const repo = buildRepository({
          rng,
          nameRng,
          usedNames,
          projectId,
          group: leaf.group,
          organization,
          stack: leaf.stack,
          today: options.today,
        });
        repositories.push(repo);
        ownership.push(buildOwnership(rng, repo.id));
        profiles.set(repo.id, buildProfile(rng, repo, leaf.propensity, leaf.stack));
      }
    });
  }

  return { organizations, groups, repositories, ownership, profiles };
}

// ---------------------------------------------------------------------------

interface BuildRepoArgs {
  rng: Rng;
  nameRng: Rng;
  usedNames: Set<string>;
  projectId: number;
  group: Group;
  organization: Organization;
  stack: StackProfile;
  today: string;
}

const SUFFIXES = ["", "", "", "-service", "-api", "-lib", "-jobs", "-worker", "-v2", "-legacy"];

function buildRepository(args: BuildRepoArgs): Repository {
  const { rng, nameRng, usedNames, group, organization, stack, today } = args;

  const nouns = REPO_NOUNS[stack];
  let name = "";
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate = `${nameRng.pick(nouns)}${nameRng.pick(SUFFIXES)}`;
    if (!usedNames.has(candidate)) {
      name = candidate;
      break;
    }
  }
  if (name === "") name = `${nameRng.pick(nouns)}-${usedNames.size + 1}`;
  usedNames.add(name);

  // Repositories were created over a twelve-year window, weighted recent.
  const ageBand = rng.weighted<readonly [number, number]>([
    [[30, 400], 26],
    [[400, 1100], 30],
    [[1100, 2200], 24],
    [[2200, 4400], 20],
  ]);
  const createdAt = addDays(today, -rng.int(ageBand[0], ageBand[1]));

  const archived = rng.bool(stack === "legacy" ? 0.19 : 0.075);
  const emptyRepo = !archived && rng.bool(0.014);

  // Activity recency: a healthy core, a thick stale tail, and archived repos
  // that stopped moving long ago. This is what makes the staleness filter matter.
  const daysSinceActivity = archived
    ? rng.int(120, 1500)
    : rng.weighted<number>([
        [rng.int(0, 7), 30],
        [rng.int(8, 30), 22],
        [rng.int(31, 60), 13],
        [rng.int(61, 180), 16],
        [rng.int(181, 540), 12],
        [rng.int(541, 1600), 7],
      ]);

  const maxAge = daysBetween(createdAt, today);
  const lastActivityAt = addDays(today, -Math.min(daysSinceActivity, Math.max(1, maxAge - 1)));

  const languages = emptyRepo ? [] : buildLanguages(rng, stack);

  const visibility: RepoVisibility = rng.weighted<RepoVisibility>([
    ["private", 62],
    ["internal", 36],
    ["public", 2],
  ]);

  return {
    id: `prj.${args.projectId}`,
    name,
    pathWithNamespace: `${group.fullPath}/${name}`,
    groupId: group.id,
    organizationId: organization.id,
    defaultBranch: emptyRepo ? null : rng.weighted([["main", 72], ["master", 26], ["develop", 2]]),
    archived,
    visibility,
    createdAt,
    lastActivityAt,
    emptyRepo,
    languages,
    primaryLanguage: languages[0]?.language ?? null,
    topics: rng.bool(0.42) ? rng.sample(TOPIC_POOL, rng.int(1, 3)) : [],
    contributorCount: emptyRepo
      ? 0
      : Math.max(1, Math.round(rng.normal(archived ? 2 : 7, 6, 1, 64))),
    starCount: Math.max(0, Math.round(rng.normal(2, 6, 0, 120))),
  };
}

function buildLanguages(rng: Rng, stack: StackProfile): Repository["languages"] {
  const pool = STACK_LANGUAGES[stack];
  const count = Math.min(pool.length, rng.int(1, 4));
  const chosen: string[] = [];
  const remaining = [...pool];
  for (let i = 0; i < count; i += 1) {
    const total = remaining.reduce((sum, [, w]) => sum + w, 0);
    let roll = rng.next() * total;
    let pickedIndex = 0;
    for (let j = 0; j < remaining.length; j += 1) {
      roll -= remaining[j]![1];
      if (roll <= 0) {
        pickedIndex = j;
        break;
      }
    }
    chosen.push(remaining[pickedIndex]![0]);
    remaining.splice(pickedIndex, 1);
  }

  // Shares decay geometrically, then normalise to 100.
  const raw = chosen.map((_, index) => Math.pow(0.42, index) * rng.float(0.85, 1.15));
  const sum = raw.reduce((a, b) => a + b, 0);
  return chosen
    .map((language, index) => ({
      language,
      percentage: Math.round(((raw[index] ?? 0) / sum) * 1000) / 10,
    }))
    .sort((a, b) => b.percentage - a.percentage);
}

function buildOwnership(rng: Rng, repositoryId: string): OwnershipRecord {
  const source = rng.weighted<OwnershipRecord["source"]>([
    ["codeowners", 44],
    ["group_membership", 35],
    ["unknown", 21],
  ]);
  return {
    repositoryId,
    teamName: source === "unknown" ? null : rng.pick(TEAM_NAMES),
    source,
  };
}

function buildProfile(
  rng: Rng,
  repo: Repository,
  groupPropensity: number,
  stack: StackProfile,
): RepoProfile {
  let score = groupPropensity;

  // An archived repository is a museum piece — nobody configures a tool in one.
  if (repo.archived) score *= 0.07;
  if (repo.emptyRepo) score = 0;

  // More contributors, more chance someone brings a tool in.
  score *= 0.6 + Math.min(1.1, repo.contributorCount / 9);

  // Individual variance so sibling repositories don't move in lockstep.
  score *= rng.float(0.55, 1.5);

  const depth = rng.weighted<number>([
    [1, 33],
    [2, 31],
    [3, 22],
    [4, 14],
  ]);

  return {
    stack,
    groupPropensity,
    score: Math.max(0, Math.min(1.6, score)),
    depth,
    // A handful of groups run tokens without read_repository. Those repositories
    // fail every scan, and the coverage number must show it.
    persistentScanFailure: rng.bool(0.011),
  };
}
