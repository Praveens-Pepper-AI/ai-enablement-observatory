import type { IndexedDataset } from "./dataset";
import type { FilteredView } from "./filters";
import { ENABLED_STAGES } from "./metrics";

/**
 * Portfolio Compare — whitespace and concentration.
 *
 * The Overview answers "how far along is the estate". This module answers the
 * two questions that actually change a decision:
 *
 *   Whitespace     — which business units hold the most *unconverted* estate,
 *                    so a rollout there would move the enterprise number.
 *   Concentration  — how much of today's enablement rests on a handful of
 *                    groups, and therefore how fragile the trend is.
 *
 * Both are derived measures. Every one states its formula and its denominator
 * on screen, and none of them says anything about people.
 */

// ---------------------------------------------------------------------------
// Wilson score interval
// ---------------------------------------------------------------------------

/**
 * Lower and upper bounds of the Wilson score interval for a proportion.
 *
 * This is the piece that stops a small denominator dominating a ranking. A
 * group with 7 of 11 repositories has a point estimate of 64%, but so few
 * observations that the true rate could plausibly be anywhere from ~35% to
 * ~85%. A group with 33 of 58 sits at 57% with a far tighter interval. Sorting
 * on the point estimate puts the small group first; sorting on the *lower*
 * bound puts the group we actually have evidence about first.
 *
 * Wilson rather than the normal approximation because it stays well behaved at
 * small n and at proportions near 0 or 1 — exactly the cases that break the
 * naive interval, and exactly the cases in this estate.
 */
export function wilsonInterval(
  successes: number,
  trials: number,
  z = 1.96,
): { lower: number; upper: number } {
  if (trials <= 0) return { lower: 0, upper: 0 };

  const p = successes / trials;
  const z2 = z * z;
  const denominator = 1 + z2 / trials;
  const centre = p + z2 / (2 * trials);
  const margin = z * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials));

  return {
    lower: Math.max(0, (centre - margin) / denominator),
    upper: Math.min(1, (centre + margin) / denominator),
  };
}

// ---------------------------------------------------------------------------
// Per-unit rows
// ---------------------------------------------------------------------------

export type PortfolioLevel = "organization" | "group";

export interface PortfolioUnit {
  id: string;
  label: string;
  parentLabel: string | null;
  /** Repositories in scope — the population. From scopeRepositories, never the matched set. */
  total: number;
  /**
   * total − unscanned. Repositories the latest sweep could actually read, and
   * therefore the only ones about which absence of evidence means anything.
   */
  readable: number;
  /** Repositories carrying current enablement evidence. */
  enabled: number;
  /**
   * readable − enabled. Unconverted estate among repositories we could read.
   *
   * Deliberately NOT `total − enabled`. A repository behind a token without
   * read access has not been shown to lack tooling — we simply could not look.
   * Counting it as opportunity would turn "unknown" into "absent", which is the
   * one inference this product refuses to make. The three parts partition the
   * population exactly: enabled + headroom + unscanned = total.
   */
  headroom: number;
  /** enabled / readable. The honest rate: evidence over what we could observe. */
  rate: number;
  /**
   * enabled / total. The population rate, kept so the relationship to the
   * Overview's figure is visible rather than quietly diverging. Always ≤ `rate`.
   */
  ratePopulation: number;
  /**
   * Wilson 95% bounds on `rate`, computed over `readable`. An unreadable
   * repository is not a trial, so it must not tighten or widen the interval.
   */
  rateLower: number;
  rateUpper: number;
  /** This unit's share of every enabled repository in scope. */
  shareOfEnabled: number;
  /** This unit's share of the in-scope estate. */
  shareOfEstate: number;
  /**
   * shareOfEnabled − shareOfEstate. Positive means the unit punches above its
   * size; negative means it is under-represented in the enabled population.
   */
  representationGap: number;
  /** Repositories the latest sweep could not fully read — unknown, not "no evidence". */
  unscanned: number;
}

export interface ConcentrationSummary {
  /** Units with at least one repository in scope. */
  unitCount: number;
  totalInScope: number;
  totalEnabled: number;
  /** Share of all enabled repositories held by the three largest holders. */
  top3Share: number;
  top3Labels: string[];
  /**
   * Herfindahl–Hirschman index over each unit's share of enabled repositories,
   * normalised to 0–1 so it is comparable across different unit counts.
   * 0 = perfectly even, 1 = everything in one unit.
   */
  hhiNormalised: number;
  /**
   * Numbers-equivalent of the raw HHI: 1 / Σ(share²). Reads as "enablement is
   * spread across about this many groups' worth", which is a far more legible
   * statement than an index value.
   */
  effectiveUnits: number;
  /** Units holding no enabled repositories at all. */
  emptyUnits: number;
  /**
   * Unconverted repositories across every unit, **excluding** those the sweep
   * could not read. Equals totalReadable − totalEnabled.
   */
  totalHeadroom: number;
  /** Repositories the latest sweep could read. */
  totalReadable: number;
  /** Repositories the latest sweep could not fully read — unknown, not absent. */
  totalUnknown: number;
}

export interface PortfolioAnalysis {
  level: PortfolioLevel;
  units: PortfolioUnit[];
  concentration: ConcentrationSummary;
  /** Minimum in-scope repositories for a unit to enter a ranked list. */
  minimumSize: number;
}

/**
 * Units smaller than this are still shown in the matrix but excluded from the
 * ranked opportunity and strength lists. Even a Wilson bound cannot make a
 * three-repository group a meaningful comparison, and putting it in a top-five
 * invites a decision it cannot support.
 */
export const MINIMUM_RANKABLE_SIZE = 10;

export function computePortfolio(
  dataset: IndexedDataset,
  view: FilteredView,
  level: PortfolioLevel = "organization",
): PortfolioAnalysis {
  const buckets = new Map<
    string,
    { label: string; parentLabel: string | null; total: number; enabled: number; unscanned: number }
  >();

  const keyFor = (repositoryId: string): { id: string; label: string; parent: string | null } | null => {
    const repo = dataset.repositoryById.get(repositoryId);
    if (!repo) return null;
    if (level === "organization") {
      const org = dataset.organizationById.get(repo.organizationId);
      return org ? { id: org.id, label: org.name, parent: org.division } : null;
    }
    // Second-level group: the unit a delivery leader actually owns.
    const ancestors = dataset.groupAncestorsById.get(repo.groupId) ?? [];
    const groupId = ancestors[1] ?? ancestors[0];
    if (!groupId) return null;
    const group = dataset.groupById.get(groupId);
    if (!group) return null;
    const org = dataset.organizationById.get(group.organizationId);
    return { id: group.id, label: group.name, parent: org?.name ?? null };
  };

  // Denominator: the population. An evidence facet must never shrink it.
  for (const repo of view.scopeRepositories) {
    const key = keyFor(repo.id);
    if (!key) continue;
    const bucket = buckets.get(key.id) ?? {
      label: key.label,
      parentLabel: key.parent,
      total: 0,
      enabled: 0,
      unscanned: 0,
    };
    bucket.total += 1;
    if (view.summaryByRepositoryId.get(repo.id)?.latestScanOutcome !== "ok") bucket.unscanned += 1;
    buckets.set(key.id, bucket);
  }

  // Numerator: the matched set.
  for (const repo of view.repositories) {
    const key = keyFor(repo.id);
    if (!key) continue;
    const bucket = buckets.get(key.id);
    if (!bucket) continue;
    const summary = view.summaryByRepositoryId.get(repo.id);
    if (summary && ENABLED_STAGES.has(summary.stage)) bucket.enabled += 1;
  }

  const totalInScope = view.scopeRepositories.length;
  const totalEnabled = [...buckets.values()].reduce((sum, b) => sum + b.enabled, 0);

  const units: PortfolioUnit[] = [...buckets.entries()]
    .filter(([, b]) => b.total > 0)
    .map(([id, b]) => {
      const readable = Math.max(0, b.total - b.unscanned);
      const rate = readable === 0 ? 0 : b.enabled / readable;
      const { lower, upper } = wilsonInterval(b.enabled, readable);
      const shareOfEnabled = totalEnabled === 0 ? 0 : b.enabled / totalEnabled;
      const shareOfEstate = totalInScope === 0 ? 0 : b.total / totalInScope;
      return {
        id,
        label: b.label,
        parentLabel: b.parentLabel,
        total: b.total,
        readable,
        enabled: b.enabled,
        headroom: Math.max(0, readable - b.enabled),
        rate,
        ratePopulation: b.total === 0 ? 0 : b.enabled / b.total,
        rateLower: lower,
        rateUpper: upper,
        shareOfEnabled,
        shareOfEstate,
        representationGap: shareOfEnabled - shareOfEstate,
        unscanned: b.unscanned,
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    level,
    units,
    concentration: summariseConcentration(units, totalInScope, totalEnabled),
    minimumSize: MINIMUM_RANKABLE_SIZE,
  };
}

/**
 * Concentration is computed over shares of the **enabled** population, so it is
 * already clean with respect to unreadable repositories: an unknown never
 * enters the numerator, and the shares sum to one across enabled repositories
 * regardless of how many we failed to read. HHI, effective units and top-three
 * share therefore need no correction. Only `totalHeadroom` was affected, and
 * that is fixed at the unit level. Population semantics stay as stated:
 * `totalInScope` remains the full population, not the readable subset.
 */
function summariseConcentration(
  units: PortfolioUnit[],
  totalInScope: number,
  totalEnabled: number,
): ConcentrationSummary {
  const byEnabled = [...units].sort((a, b) => b.enabled - a.enabled);
  const top3 = byEnabled.slice(0, 3);

  // Raw HHI over shares of the enabled population.
  const rawHhi = units.reduce((sum, unit) => sum + unit.shareOfEnabled ** 2, 0);
  const n = units.length;

  // Normalising against the minimum attainable HHI (1/n) makes the index
  // comparable when the unit count changes with the filters.
  const hhiNormalised = n <= 1 ? (totalEnabled > 0 ? 1 : 0) : Math.max(0, (rawHhi - 1 / n) / (1 - 1 / n));

  return {
    unitCount: n,
    totalInScope,
    totalEnabled,
    top3Share: totalEnabled === 0 ? 0 : top3.reduce((sum, u) => sum + u.enabled, 0) / totalEnabled,
    top3Labels: top3.filter((u) => u.enabled > 0).map((u) => u.label),
    hhiNormalised,
    effectiveUnits: rawHhi > 0 ? 1 / rawHhi : 0,
    emptyUnits: units.filter((u) => u.enabled === 0).length,
    totalHeadroom: units.reduce((sum, u) => sum + u.headroom, 0),
    totalReadable: units.reduce((sum, u) => sum + u.readable, 0),
    totalUnknown: units.reduce((sum, u) => sum + u.unscanned, 0),
  };
}

// ---------------------------------------------------------------------------
// Ranked views
// ---------------------------------------------------------------------------

/**
 * Whitespace: where the largest unconverted estate sits.
 *
 * Ranked by absolute headroom (readable − enabled) rather than by rate. A
 * 12-repository group at 8% is a rounding error; a large group at a middling
 * rate holds far more unconverted repositories and is where a rollout would
 * actually move the enterprise number. Rate is shown beside it so the reader
 * sees both. Repositories the sweep could not read are excluded from headroom —
 * they are unknown, not opportunity.
 */
export function rankByWhitespace(analysis: PortfolioAnalysis, limit = 6): PortfolioUnit[] {
  return analysis.units
    .filter((unit) => unit.total >= analysis.minimumSize)
    .sort((a, b) => b.headroom - a.headroom || a.rate - b.rate)
    .slice(0, limit);
}

/**
 * Weakest units by the *upper* bound of their rate: even the optimistic reading
 * of their evidence is low. Using the upper bound means a small group cannot be
 * called a laggard on thin data.
 */
export function rankByWeakness(analysis: PortfolioAnalysis, limit = 6): PortfolioUnit[] {
  return analysis.units
    .filter((unit) => unit.total >= analysis.minimumSize)
    .sort((a, b) => a.rateUpper - b.rateUpper)
    .slice(0, limit);
}

/**
 * Strongest units by the *lower* bound: even the pessimistic reading is high.
 * This is what prevents a 7-of-11 group topping the list ahead of 33-of-58.
 */
export function rankByStrength(analysis: PortfolioAnalysis, limit = 6): PortfolioUnit[] {
  return analysis.units
    .filter((unit) => unit.total >= analysis.minimumSize)
    .sort((a, b) => b.rateLower - a.rateLower)
    .slice(0, limit);
}
