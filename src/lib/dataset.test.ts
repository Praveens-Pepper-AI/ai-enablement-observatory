import { describe, expect, it } from "vitest";

import { getDataset, indexDataset } from "./dataset";
import { buildDataset, DATASET_SEED, DATASET_TODAY, SCAN_WEEKS } from "./generate";
import {
  applyFilters,
  DEFAULT_FILTERS,
  describeScope,
  parseFilters,
  serializeFilters,
} from "./filters";
import {
  computeAdoptionSeries,
  computeHeadline,
  computeOrganizationBreakdown,
  computeScanHealth,
  ENABLED_STAGES,
} from "./metrics";
import { isEnablementSignature, SIGNATURE_BY_ID } from "./signatures";
import { isBefore, isOnOrBefore } from "./dates";
import { ADOPTION_STAGES } from "./types";

const dataset = getDataset();

describe("generator", () => {
  it("is deterministic for a fixed seed", () => {
    const a = buildDataset(DATASET_SEED);
    const b = buildDataset(DATASET_SEED);
    expect(a.repositories.length).toBe(b.repositories.length);
    expect(a.observations.length).toBe(b.observations.length);
    expect(a.repositories[17]?.pathWithNamespace).toBe(b.repositories[17]?.pathWithNamespace);
    expect(a.summaries[42]).toEqual(b.summaries[42]);
  });

  it("produces a differently shaped estate for a different seed", () => {
    const other = buildDataset(DATASET_SEED + 1);
    expect(other.repositories[17]?.pathWithNamespace).not.toBe(
      dataset.repositories[17]?.pathWithNamespace,
    );
  });

  it("builds a plausibly sized enterprise", () => {
    expect(dataset.repositories.length).toBeGreaterThan(900);
    expect(dataset.repositories.length).toBeLessThan(2000);
    expect(dataset.organizations.length).toBe(8);
    expect(dataset.groups.length).toBeGreaterThan(30);
    expect(dataset.scanRuns.length).toBe(SCAN_WEEKS);
  });

  it("gives every repository exactly one ownership record and one summary", () => {
    expect(dataset.ownership.length).toBe(dataset.repositories.length);
    expect(dataset.summaries.length).toBe(dataset.repositories.length);
    for (const repo of dataset.repositories) {
      expect(dataset.ownershipByRepositoryId.has(repo.id)).toBe(true);
      expect(dataset.summaryByRepositoryId.has(repo.id)).toBe(true);
    }
  });

  it("leaves a realistic share of repositories without a resolvable owner", () => {
    const unknown = dataset.ownership.filter((o) => o.source === "unknown").length;
    const share = unknown / dataset.ownership.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.35);
  });

  it("never observes an artifact before its repository existed", () => {
    for (const obs of dataset.observations) {
      const repo = dataset.repositoryById.get(obs.repositoryId);
      expect(repo).toBeDefined();
      expect(isBefore(obs.observedAt, repo!.createdAt)).toBe(false);
    }
  });

  it("only emits observations on real scan-run dates", () => {
    const runDates = new Set(dataset.scanRuns.map((run) => run.startedAt));
    for (const obs of dataset.observations) {
      expect(runDates.has(obs.observedAt)).toBe(true);
    }
  });

  it("references a catalogued signature from every observation", () => {
    for (const obs of dataset.observations) {
      expect(SIGNATURE_BY_ID.has(obs.signatureId)).toBe(true);
    }
  });

  it("orders every artifact log with an addition first", () => {
    const byKey = new Map<string, string[]>();
    for (const obs of dataset.observations) {
      const key = `${obs.repositoryId}::${obs.signatureId}`;
      const list = byKey.get(key);
      if (list) list.push(obs.change);
      else byKey.set(key, [obs.change]);
    }
    for (const changes of byKey.values()) {
      expect(changes[0]).toBe("added");
    }
  });

  it("keeps the artifact commit date on or before the date it was observed", () => {
    for (const obs of dataset.observations) {
      expect(isOnOrBefore(obs.commitDate, obs.observedAt)).toBe(true);
    }
  });

  it("retains per-repository scan detail only for recent runs", () => {
    const runIds = new Set(dataset.scanTargets.map((t) => t.scanRunId));
    expect(runIds.size).toBeLessThanOrEqual(8);
    const latest = dataset.scanRuns.at(-1);
    expect(latest).toBeDefined();
    expect(runIds.has(latest!.id)).toBe(true);
  });

  it("never reaches full scan coverage, because some repositories genuinely cannot be read", () => {
    const health = computeScanHealth(dataset);
    expect(health.coverage).toBeGreaterThan(0.9);
    expect(health.coverage).toBeLessThan(1);
    expect(health.failureReasons.length).toBeGreaterThan(1);
  });

  it("marks the three known degraded runs", () => {
    expect(dataset.scanRuns.filter((r) => r.status === "degraded").length).toBe(3);
  });
});

describe("summary derivation", () => {
  it("agrees with the artifact states it was derived from", () => {
    for (const summary of dataset.summaries) {
      const states = (dataset.artifactStatesByRepositoryId.get(summary.repositoryId) ?? []).filter(
        (s) => isEnablementSignature(s.signatureId),
      );
      const present = states.filter((s) => s.present).length;
      expect(summary.currentArtifactCount).toBe(present);
      expect(summary.removedArtifactCount).toBe(states.length - present);
      if (states.length === 0) expect(summary.stage).toBe("none");
      if (states.length > 0 && present === 0) expect(summary.stage).toBe("lapsed");
      if (present > 0) expect(ENABLED_STAGES.has(summary.stage)).toBe(true);
    }
  });

  it("lands the enterprise enablement rate in a believable band", () => {
    const enabled = dataset.summaries.filter((s) => ENABLED_STAGES.has(s.stage)).length;
    const rate = enabled / dataset.summaries.length;
    expect(rate).toBeGreaterThan(0.15);
    expect(rate).toBeLessThan(0.6);
  });

  it("produces every adoption stage somewhere in the estate", () => {
    const stages = new Set(dataset.summaries.map((s) => s.stage));
    expect(stages).toContain("none");
    expect(stages).toContain("experimenting");
    expect(stages).toContain("active");
    expect(stages).toContain("embedded");
    expect(stages).toContain("lapsed");
  });

  it("excludes product-SDK and policy signals from the enablement stage", () => {
    const sdkOnly = dataset.repositories.filter((repo) => {
      const states = dataset.artifactStatesByRepositoryId.get(repo.id) ?? [];
      return states.length > 0 && states.every((s) => !isEnablementSignature(s.signatureId));
    });
    expect(sdkOnly.length).toBeGreaterThan(0);
    for (const repo of sdkOnly) {
      expect(dataset.summaryByRepositoryId.get(repo.id)?.stage).toBe("none");
    }
  });
});

describe("indexing", () => {
  it("resolves a full ancestor chain for every group", () => {
    const reindexed = indexDataset(buildDataset(DATASET_SEED));
    for (const group of reindexed.groups) {
      const chain = reindexed.groupAncestorsById.get(group.id);
      expect(chain).toBeDefined();
      expect(chain!.at(-1)).toBe(group.id);
      expect(chain!.length).toBe(group.depth + 1);
    }
  });
});

describe("default view", () => {
  const view = applyFilters(dataset, DEFAULT_FILTERS);

  it("excludes stale and archived repositories by default", () => {
    for (const repo of view.repositories) {
      expect(repo.archived).toBe(false);
    }
    expect(view.staleExcludedCount).toBeGreaterThan(0);
    expect(view.repositories.length).toBeLessThan(dataset.repositories.length);
  });

  it("reports the number it hid", () => {
    const withStale = applyFilters(dataset, { ...DEFAULT_FILTERS, includeStale: true });
    expect(withStale.repositories.length).toBe(
      view.repositories.length + view.staleExcludedCount,
    );
  });

  it("keeps the headline denominator equal to the repositories on screen", () => {
    const headline = computeHeadline(dataset, view);
    expect(headline.inScope).toBe(view.repositories.length);
    expect(headline.enabled).toBeLessThanOrEqual(headline.inScope);
    expect(headline.rateAmongScanned).toBeGreaterThanOrEqual(headline.enablementRate);
  });

  it("builds a weekly series that ends at the latest scan", () => {
    const series = computeAdoptionSeries(dataset, view);
    expect(series.length).toBe(SCAN_WEEKS);
    expect(series.at(-1)?.date).toBe(dataset.scanRuns.at(-1)?.startedAt);
    expect(series.at(-1)!.enabled).toBeGreaterThan(series[0]!.enabled);
  });

  it("matches the series endpoint to the headline enabled count", () => {
    const series = computeAdoptionSeries(dataset, view);
    const headline = computeHeadline(dataset, view);
    expect(series.at(-1)!.enabled).toBe(headline.enabled);
  });
});

describe("filter semantics", () => {
  it("round-trips through the URL", () => {
    const filters = {
      ...DEFAULT_FILTERS,
      families: ["claude_code" as const, "cursor" as const],
      stages: ["embedded" as const],
      stalenessDays: 120,
      includeStale: true,
      archived: "all" as const,
      query: "payments",
      sort: "activity" as const,
      direction: "desc" as const,
      page: 3,
    };
    const parsed = parseFilters(Object.fromEntries(serializeFilters(filters)));
    expect(parsed).toEqual(filters);
  });

  it("omits defaults from the URL", () => {
    expect([...serializeFilters(DEFAULT_FILTERS).keys()]).toHaveLength(0);
  });

  it("ignores values outside the known vocabulary", () => {
    const parsed = parseFilters({ fam: "claude_code,not_a_tool", stage: "invented" });
    expect(parsed.families).toEqual(["claude_code"]);
    expect(parsed.stages).toEqual([]);
  });

  it("narrows to a single tool family without changing what that family means", () => {
    const view = applyFilters(dataset, {
      ...DEFAULT_FILTERS,
      families: ["cursor"],
      includeStale: true,
      archived: "all",
    });
    expect(view.repositories.length).toBeGreaterThan(0);
    for (const repo of view.repositories) {
      const states = view.artifactStatesByRepositoryId.get(repo.id) ?? [];
      const hasCursor = states.some(
        (s) => s.present && SIGNATURE_BY_ID.get(s.signatureId)?.toolFamily === "cursor",
      );
      expect(hasCursor).toBe(true);
    }
  });

  it("finds repositories that removed their artifacts when asked for removals", () => {
    const view = applyFilters(dataset, {
      ...DEFAULT_FILTERS,
      artifactState: "removed",
      includeStale: true,
      archived: "all",
    });
    expect(view.repositories.length).toBeGreaterThan(0);
    for (const repo of view.repositories) {
      const states = view.artifactStatesByRepositoryId.get(repo.id) ?? [];
      expect(states.some((s) => !s.present && isEnablementSignature(s.signatureId))).toBe(true);
    }
  });

  it("scopes to an organization by group ancestry", () => {
    const org = dataset.organizations[0]!;
    const view = applyFilters(dataset, {
      ...DEFAULT_FILTERS,
      organizations: [org.id],
      includeStale: true,
      archived: "all",
    });
    expect(view.repositories.length).toBeGreaterThan(0);
    for (const repo of view.repositories) expect(repo.organizationId).toBe(org.id);
  });

  it("reconstructs a smaller estate when the window ends in the past", () => {
    const midpoint = dataset.scanRuns[Math.floor(SCAN_WEEKS / 2)]!.startedAt;
    const past = applyFilters(dataset, { ...DEFAULT_FILTERS, to: midpoint });
    const now = applyFilters(dataset, DEFAULT_FILTERS);
    expect(past.isHistoricalView).toBe(true);
    const pastEnabled = computeHeadline(dataset, past).enabled;
    const nowEnabled = computeHeadline(dataset, now).enabled;
    expect(pastEnabled).toBeLessThan(nowEnabled);
  });

  it("agrees between the headline and the series in a point-in-time view", () => {
    const midpoint = dataset.scanRuns[Math.floor(SCAN_WEEKS / 2)]!.startedAt;
    const past = applyFilters(dataset, { ...DEFAULT_FILTERS, to: midpoint });
    const headline = computeHeadline(dataset, past);
    const series = computeAdoptionSeries(dataset, past);

    // Repositories created after the as-of date are not part of the population.
    for (const repo of past.scopeRepositories) {
      expect(isOnOrBefore(repo.createdAt, midpoint)).toBe(true);
    }
    expect(series.at(-1)?.inScope).toBe(headline.inScope);
    expect(series.at(-1)?.enabled).toBe(headline.enabled);
    expect(series.at(-1)?.rate).toBeCloseTo(headline.enablementRate, 10);
  });

  it("never dates an artifact state after the window end", () => {
    const midpoint = dataset.scanRuns[Math.floor(SCAN_WEEKS / 2)]!.startedAt;
    const past = applyFilters(dataset, { ...DEFAULT_FILTERS, to: midpoint });
    for (const states of past.artifactStatesByRepositoryId.values()) {
      for (const state of states) {
        expect(isOnOrBefore(state.lastSeenAt, midpoint)).toBe(true);
      }
    }
  });

  it("holds the denominator fixed when an evidence facet narrows the numerator", () => {
    const base = applyFilters(dataset, DEFAULT_FILTERS);
    const cursor = applyFilters(dataset, { ...DEFAULT_FILTERS, families: ["cursor"] });

    // The population must not move; only the matched set does.
    expect(cursor.scopeRepositories.length).toBe(base.scopeRepositories.length);
    expect(cursor.repositories.length).toBeLessThan(cursor.scopeRepositories.length);
    expect(cursor.evidenceFacetActive).toBe(true);
    expect(base.evidenceFacetActive).toBe(false);

    const headline = computeHeadline(dataset, cursor);
    expect(headline.inScope).toBe(base.scopeRepositories.length);
    expect(headline.matched).toBe(cursor.repositories.length);

    // The bug this guards against: a filtered view reporting 100% adoption
    // because the denominator collapsed onto the numerator.
    expect(headline.enablementRate).toBeLessThan(0.5);
    expect(headline.enablementRate).toBeGreaterThan(0);
  });

  it("keeps the stage distribution summing to the denominator", () => {
    for (const filters of [
      DEFAULT_FILTERS,
      { ...DEFAULT_FILTERS, families: ["claude_code" as const] },
      { ...DEFAULT_FILTERS, stages: ["embedded" as const] },
    ]) {
      const view = applyFilters(dataset, filters);
      const headline = computeHeadline(dataset, view);
      const total = ADOPTION_STAGES.reduce((sum, stage) => sum + headline.byStage[stage], 0);
      expect(total).toBe(headline.inScope);
    }
  });

  it("keeps the weekly series denominator equal to the population", () => {
    const view = applyFilters(dataset, { ...DEFAULT_FILTERS, families: ["cursor"] });
    const series = computeAdoptionSeries(dataset, view);
    const headline = computeHeadline(dataset, view);
    expect(series.at(-1)?.inScope).toBe(headline.inScope);
    expect(series.at(-1)?.enabled).toBe(headline.enabled);
  });

  it("reports organisation totals from the population and enabled from the matched set", () => {
    const view = applyFilters(dataset, { ...DEFAULT_FILTERS, families: ["cursor"] });
    const base = applyFilters(dataset, DEFAULT_FILTERS);
    const orgs = computeOrganizationBreakdown(dataset, view);
    const baseOrgs = computeOrganizationBreakdown(dataset, base);

    const totalFor = (rows: typeof orgs, id: string): number =>
      rows.find((row) => row.id === id)?.total ?? 0;

    for (const org of dataset.organizations) {
      expect(totalFor(orgs, org.id)).toBe(totalFor(baseOrgs, org.id));
    }
    for (const org of orgs) {
      expect(org.enabled).toBeLessThanOrEqual(org.total);
      expect(org.rate).toBeLessThanOrEqual(1);
    }
  });

  it("returns an empty matched set on an impossible combination, keeping the population", () => {
    // A repository cannot both have no evidence and carry Claude Code.
    const view = applyFilters(dataset, {
      ...DEFAULT_FILTERS,
      stages: ["none"],
      families: ["claude_code"],
    });
    expect(view.repositories).toEqual([]);
    expect(view.scopeRepositories.length).toBeGreaterThan(0);

    const headline = computeHeadline(dataset, view);
    expect(headline.matched).toBe(0);
    expect(headline.enabled).toBe(0);
    expect(headline.enablementRate).toBe(0);
    // The denominator survives, so the page can still say what it searched.
    expect(headline.inScope).toBe(view.scopeRepositories.length);
  });

  it("returns zero on both sides when the scope itself is empty", () => {
    const view = applyFilters(dataset, { ...DEFAULT_FILTERS, query: "no-such-repository-anywhere" });
    expect(view.scopeRepositories).toEqual([]);
    const headline = computeHeadline(dataset, view);
    expect(headline.inScope).toBe(0);
    expect(headline.enablementRate).toBe(0);
  });
});

describe("scope description copy", () => {
  it("describes the default view as excluding dormant repositories", () => {
    const text = describeScope(DEFAULT_FILTERS);
    expect(text).toBe("Showing active repositories with a push in the last 60 days.");
  });

  it("stops claiming recent activity once stale repositories are included", () => {
    // The defect this guards: the sentence used to be unconditional, so with
    // ?incstale=1 it claimed "activity in the last 60 days" while dormant
    // repositories were on screen directly beneath it.
    const text = describeScope({ ...DEFAULT_FILTERS, includeStale: true });
    expect(text).toBe("Showing active repositories, including those with no push in over 60 days.");
    expect(text).not.toContain("with a push in the last");
  });

  it("names the current threshold in both states, because it is editable", () => {
    for (const includeStale of [false, true]) {
      const text = describeScope({ ...DEFAULT_FILTERS, includeStale, stalenessDays: 120 });
      expect(text).toContain("120 days");
      expect(text).not.toContain("60 days");
    }
  });

  it("uses a singular day at a one-day threshold", () => {
    expect(describeScope({ ...DEFAULT_FILTERS, stalenessDays: 1 })).toContain("last 1 day.");
    expect(
      describeScope({ ...DEFAULT_FILTERS, stalenessDays: 1, includeStale: true }),
    ).toContain("over 1 day.");
  });

  it("reflects the archived filter in the population it names", () => {
    expect(describeScope({ ...DEFAULT_FILTERS, archived: "archived" })).toContain(
      "archived repositories",
    );
    expect(describeScope({ ...DEFAULT_FILTERS, archived: "all" })).toContain(
      "active and archived repositories",
    );
  });

  it("never describes a state the filters are not actually in", () => {
    // Every combination must be self-consistent: the sentence may not promise
    // recency when stale repositories are included, in any archived mode.
    for (const archived of ["active", "archived", "all"] as const) {
      for (const includeStale of [false, true]) {
        const text = describeScope({ ...DEFAULT_FILTERS, archived, includeStale });
        expect(text.includes("including those with no push")).toBe(includeStale);
        expect(text.includes("with a push in the last")).toBe(!includeStale);
      }
    }
  });
});

describe("reference date", () => {
  it("keeps every repository's last activity on or before the dataset date", () => {
    for (const repo of dataset.repositories) {
      expect(isOnOrBefore(repo.lastActivityAt, DATASET_TODAY)).toBe(true);
      expect(isOnOrBefore(repo.createdAt, repo.lastActivityAt)).toBe(true);
    }
  });
});
