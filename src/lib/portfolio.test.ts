import { describe, expect, it } from "vitest";

import { getDataset } from "./dataset";
import { applyFilters, DEFAULT_FILTERS } from "./filters";
import {
  computePortfolio,
  MINIMUM_RANKABLE_SIZE,
  rankByStrength,
  rankByWeakness,
  rankByWhitespace,
  wilsonInterval,
} from "./portfolio";

const dataset = getDataset();
const view = applyFilters(dataset, DEFAULT_FILTERS);

describe("Wilson interval", () => {
  it("brackets the point estimate", () => {
    for (const [s, n] of [
      [7, 11],
      [33, 58],
      [1, 3],
      [0, 40],
      [40, 40],
    ] as Array<[number, number]>) {
      const { lower, upper } = wilsonInterval(s, n);
      const p = s / n;
      expect(lower).toBeLessThanOrEqual(p + 1e-9);
      expect(upper).toBeGreaterThanOrEqual(p - 1e-9);
      expect(lower).toBeGreaterThanOrEqual(0);
      expect(upper).toBeLessThanOrEqual(1);
    }
  });

  it("is wider for a small denominator at the same rate", () => {
    const small = wilsonInterval(6, 10);
    const large = wilsonInterval(60, 100);
    expect(small.upper - small.lower).toBeGreaterThan(large.upper - large.lower);
  });

  it("stops a small high-rate group outranking a larger one — the ranking bug", () => {
    // 7/11 = 63.6% beats 33/58 = 56.9% on the point estimate.
    expect(7 / 11).toBeGreaterThan(33 / 58);
    // On the lower bound, the group we actually have evidence about wins.
    expect(wilsonInterval(7, 11).lower).toBeLessThan(wilsonInterval(33, 58).lower);
  });

  it("returns a degenerate interval for an empty denominator", () => {
    expect(wilsonInterval(0, 0)).toEqual({ lower: 0, upper: 0 });
  });

  it("never produces an interval outside [0, 1] at the extremes", () => {
    expect(wilsonInterval(0, 5).lower).toBe(0);
    expect(wilsonInterval(5, 5).upper).toBe(1);
  });
});

describe("portfolio units", () => {
  const analysis = computePortfolio(dataset, view, "organization");

  it("covers the whole in-scope estate exactly once", () => {
    const summed = analysis.units.reduce((sum, u) => sum + u.total, 0);
    expect(summed).toBe(view.scopeRepositories.length);
    expect(analysis.concentration.totalInScope).toBe(view.scopeRepositories.length);
  });

  it("partitions every unit into enabled, headroom and unknown", () => {
    // The defect this guards: headroom was `total - enabled`, which swept
    // unreadable repositories into "opportunity" while the page caveat claimed
    // they were held out. Absence of evidence is only meaningful where we could
    // actually look.
    for (const unit of analysis.units) {
      expect(unit.enabled + unit.headroom + unit.unscanned).toBe(unit.total);
      expect(unit.readable).toBe(unit.total - unit.unscanned);
      expect(unit.enabled).toBeLessThanOrEqual(unit.readable);
      expect(unit.headroom).toBeGreaterThanOrEqual(0);
    }
  });

  it("rates evidence against what could be read, not against the population", () => {
    for (const unit of analysis.units) {
      if (unit.readable > 0) expect(unit.rate).toBeCloseTo(unit.enabled / unit.readable, 10);
      expect(unit.ratePopulation).toBeCloseTo(unit.enabled / unit.total, 10);
      // Unknowns can only drag the population rate down relative to the honest one.
      expect(unit.ratePopulation).toBeLessThanOrEqual(unit.rate + 1e-9);
    }
  });

  it("excludes unknowns from total headroom", () => {
    const c = analysis.concentration;
    expect(c.totalReadable).toBe(c.totalInScope - c.totalUnknown);
    expect(c.totalHeadroom).toBe(c.totalReadable - c.totalEnabled);
    // Strictly fewer than the old, wrong figure whenever anything was unreadable.
    expect(c.totalUnknown).toBeGreaterThan(0);
    expect(c.totalHeadroom).toBeLessThan(c.totalInScope - c.totalEnabled);
  });

  it("brackets the readable rate, not the population rate, with the Wilson interval", () => {
    for (const unit of analysis.units) {
      expect(unit.rateLower).toBeLessThanOrEqual(unit.rate + 1e-9);
      expect(unit.rateUpper).toBeGreaterThanOrEqual(unit.rate - 1e-9);
    }
  });

  it("makes shares sum to one", () => {
    const enabledShare = analysis.units.reduce((s, u) => s + u.shareOfEnabled, 0);
    const estateShare = analysis.units.reduce((s, u) => s + u.shareOfEstate, 0);
    expect(enabledShare).toBeCloseTo(1, 9);
    expect(estateShare).toBeCloseTo(1, 9);
  });

  it("keeps the Wilson bounds around every unit's rate", () => {
    for (const unit of analysis.units) {
      expect(unit.rateLower).toBeLessThanOrEqual(unit.rate + 1e-9);
      expect(unit.rateUpper).toBeGreaterThanOrEqual(unit.rate - 1e-9);
    }
  });

  it("holds the denominator when an evidence facet narrows the numerator", () => {
    const filtered = applyFilters(dataset, { ...DEFAULT_FILTERS, families: ["cursor"] });
    const facetAnalysis = computePortfolio(dataset, filtered, "organization");

    // Population identical; only the enabled counts move.
    expect(facetAnalysis.concentration.totalInScope).toBe(analysis.concentration.totalInScope);
    for (const unit of facetAnalysis.units) {
      const base = analysis.units.find((u) => u.id === unit.id);
      expect(unit.total).toBe(base?.total);
      expect(unit.enabled).toBeLessThanOrEqual(base?.enabled ?? 0);
      expect(unit.rate).toBeLessThanOrEqual(1);
    }
    // The bug this guards: a facet must not drive any unit to 100%.
    expect(facetAnalysis.units.every((u) => u.rate < 1)).toBe(true);
  });
});

describe("whitespace ranking", () => {
  const analysis = computePortfolio(dataset, view, "group");

  it("excludes units too small to rank", () => {
    for (const unit of rankByWhitespace(analysis)) {
      expect(unit.total).toBeGreaterThanOrEqual(MINIMUM_RANKABLE_SIZE);
    }
  });

  it("orders by absolute unconverted estate, not by rate", () => {
    const ranked = rankByWhitespace(analysis, 8);
    for (let i = 1; i < ranked.length; i += 1) {
      expect(ranked[i - 1]!.headroom).toBeGreaterThanOrEqual(ranked[i]!.headroom);
    }
    // A big partially-enabled unit must be able to outrank a tiny empty one.
    const top = ranked[0];
    expect(top).toBeDefined();
    expect(top!.headroom).toBeGreaterThan(MINIMUM_RANKABLE_SIZE);
  });

  it("ranks strength on the lower bound, so thin evidence cannot top the list", () => {
    const strongest = rankByStrength(analysis, 5);
    for (let i = 1; i < strongest.length; i += 1) {
      expect(strongest[i - 1]!.rateLower).toBeGreaterThanOrEqual(strongest[i]!.rateLower);
    }
    // No unit in the list should owe its position purely to a small denominator.
    for (const unit of strongest) {
      expect(unit.total).toBeGreaterThanOrEqual(MINIMUM_RANKABLE_SIZE);
    }
  });

  it("ranks weakness on the upper bound", () => {
    const weakest = rankByWeakness(analysis, 5);
    for (let i = 1; i < weakest.length; i += 1) {
      expect(weakest[i - 1]!.rateUpper).toBeLessThanOrEqual(weakest[i]!.rateUpper);
    }
  });
});

describe("concentration", () => {
  const analysis = computePortfolio(dataset, view, "group");
  const c = analysis.concentration;

  it("reports a top-three share inside [0, 1]", () => {
    expect(c.top3Share).toBeGreaterThan(0);
    expect(c.top3Share).toBeLessThanOrEqual(1);
    expect(c.top3Labels.length).toBeLessThanOrEqual(3);
  });

  it("keeps the normalised index inside [0, 1]", () => {
    expect(c.hhiNormalised).toBeGreaterThanOrEqual(0);
    expect(c.hhiNormalised).toBeLessThanOrEqual(1);
  });

  it("never claims more effective units than actually exist", () => {
    expect(c.effectiveUnits).toBeGreaterThan(0);
    expect(c.effectiveUnits).toBeLessThanOrEqual(c.unitCount + 1e-9);
  });

  it("shows a perfectly even split as low concentration", () => {
    const even = [10, 10, 10, 10].map((enabled, i) => ({
      id: String(i), label: String(i), parentLabel: null,
      total: 20, readable: 20, enabled, headroom: 20 - enabled, rate: 0.5,
      ratePopulation: 0.5, rateLower: 0.3, rateUpper: 0.7,
      shareOfEnabled: 0.25, shareOfEstate: 0.25, representationGap: 0, unscanned: 0,
    }));
    const rawHhi = even.reduce((s, u) => s + u.shareOfEnabled ** 2, 0);
    expect(1 / rawHhi).toBeCloseTo(4, 9); // four effective units from four equal ones
    expect((rawHhi - 1 / 4) / (1 - 1 / 4)).toBeCloseTo(0, 9);
  });

  it("agrees with the total enabled count in the current view", () => {
    const summed = analysis.units.reduce((s, u) => s + u.enabled, 0);
    expect(summed).toBe(c.totalEnabled);
    // Not `totalInScope - totalEnabled`: that was the defect. Unreadable
    // repositories sit outside both enabled and headroom.
    expect(c.totalHeadroom).toBe(c.totalReadable - c.totalEnabled);
    expect(c.totalEnabled + c.totalHeadroom + c.totalUnknown).toBe(c.totalInScope);
  });
});
