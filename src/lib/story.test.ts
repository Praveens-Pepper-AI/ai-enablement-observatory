import { describe, expect, it } from "vitest";

import { getDataset } from "./dataset";
import { isBefore } from "./dates";
import { applyFilters, parseFilters, type SearchParamsInput } from "./filters";
import {
  MATRIX_COLUMNS,
  MATRIX_ROWS,
  MOVEMENT_KINDS,
  STAGE_LEVEL,
  STORY_DEFAULT_SPAN_SWEEPS,
  buildReadabilityLookup,
  columnOf,
  computeAdoptionStory,
  reconstructStageTimeline,
  rowOf,
} from "./story";
import { ADOPTION_STAGES } from "./types";

const dataset = getDataset();

function viewFor(params: SearchParamsInput = {}) {
  return applyFilters(dataset, parseFilters(params));
}

function storyFor(params: SearchParamsInput = {}) {
  const story = computeAdoptionStory(dataset, viewFor(params));
  expect(story).not.toBeNull();
  return story!;
}

// ---------------------------------------------------------------------------

describe("weekly stage reconstruction", () => {
  it("agrees with the ordinary fold at the final sweep", () => {
    const view = viewFor();
    const timeline = reconstructStageTimeline(dataset, dataset.repositories, view.asOf);
    const last = timeline.sweeps.length - 1;

    let compared = 0;
    for (const repo of dataset.repositories) {
      const stages = timeline.stageByRepositoryId.get(repo.id);
      expect(stages).toBeDefined();
      const summary = dataset.summaryByRepositoryId.get(repo.id);
      expect(summary).toBeDefined();
      expect(stages![last]).toBe(summary!.stage);
      compared += 1;
    }
    expect(compared).toBe(dataset.repositories.length);
  });

  it("agrees with an independent as-of reconstruction at an earlier sweep", () => {
    // The point-in-time path in `applyFilters` re-folds the log from scratch.
    // Walking the log sweep by sweep must land on exactly the same stage.
    const target = dataset.scanRuns[40];
    expect(target).toBeDefined();
    const view = viewFor({ to: target!.startedAt });
    const timeline = reconstructStageTimeline(dataset, view.repositories, view.asOf);
    const last = timeline.sweeps.length - 1;

    expect(timeline.sweeps.at(-1)?.date).toBe(target!.startedAt);
    expect(view.repositories.length).toBeGreaterThan(0);

    for (const repo of view.repositories) {
      const stages = timeline.stageByRepositoryId.get(repo.id);
      const summary = view.summaryByRepositoryId.get(repo.id);
      expect(stages![last]).toBe(summary!.stage);
    }
  });

  it("reports no stage at all for sweeps that ran before a repository existed", () => {
    const view = viewFor();
    const timeline = reconstructStageTimeline(dataset, dataset.repositories, view.asOf);

    let youngRepositories = 0;
    for (const repo of dataset.repositories) {
      const stages = timeline.stageByRepositoryId.get(repo.id)!;
      let sawNull = false;
      timeline.sweeps.forEach((sweep, index) => {
        if (isBefore(sweep.date, repo.createdAt)) {
          expect(stages[index]).toBeNull();
          sawNull = true;
        } else {
          expect(stages[index]).not.toBeNull();
        }
      });
      if (sawNull) youngRepositories += 1;
    }
    // The estate genuinely grows during the window, so this must not be vacuous.
    expect(youngRepositories).toBeGreaterThan(0);
  });

  it("never lets a repository fall from lapsed back to no evidence", () => {
    // The movement ladder puts `lapsed` below `none`, which is only sound
    // because "ever configured" cannot decrease as time runs forward.
    const view = viewFor();
    const timeline = reconstructStageTimeline(dataset, dataset.repositories, view.asOf);
    for (const stages of timeline.stageByRepositoryId.values()) {
      for (let index = 1; index < stages.length; index += 1) {
        if (stages[index - 1] === "lapsed") expect(stages[index]).not.toBe("none");
      }
    }
  });
});

// ---------------------------------------------------------------------------

describe("comparison period", () => {
  it("defaults to a span whose endpoints both retain per-repository scan detail", () => {
    const story = storyFor();
    expect(story.period.spanSweeps).toBe(STORY_DEFAULT_SPAN_SWEEPS);
    expect(story.period.fromFilter).toBe(false);
    expect(story.period.startReadabilityRetained).toBe(true);
    expect(story.startReadabilityUnrecorded).toBe(0);
  });

  it("honours an explicit from filter, and reports the readability it cannot verify", () => {
    const early = dataset.scanRuns[10];
    expect(early).toBeDefined();
    const story = storyFor({ from: early!.startedAt });

    expect(story.period.fromFilter).toBe(true);
    expect(story.period.startDate).toBe(early!.startedAt);
    expect(story.period.spanSweeps).toBeGreaterThan(STORY_DEFAULT_SPAN_SWEEPS);
    // Detail for a sweep that old is no longer retained, so every comparable
    // transition is flagged as unverified rather than quietly presented as read.
    expect(story.period.startReadabilityRetained).toBe(false);
    expect(story.startReadabilityUnrecorded).toBeGreaterThan(0);
  });

  it("ends the period at the as-of sweep for a point-in-time view", () => {
    const target = dataset.scanRuns[40]!;
    const story = storyFor({ to: target.startedAt });
    expect(story.period.endDate).toBe(target.startedAt);
    expect(isBefore(story.period.startDate, target.startedAt)).toBe(true);
  });
});

// ---------------------------------------------------------------------------

describe("movement classification", () => {
  it("partitions the matched set into exactly five mutually exclusive kinds", () => {
    const story = storyFor();
    const summed = MOVEMENT_KINDS.reduce((sum, kind) => sum + story.counts[kind], 0);
    expect(summed).toBe(story.matched);
    expect(story.movements.length).toBe(story.matched);
    for (const kind of MOVEMENT_KINDS) expect(story.counts[kind]).toBeGreaterThan(0);
  });

  it("treats a repository that entered scope as an arrival, never a progression", () => {
    const story = storyFor();
    let arrivals = 0;
    for (const movement of story.movements) {
      const repo = dataset.repositoryById.get(movement.repositoryId)!;
      const isNew = isBefore(story.period.startDate, repo.createdAt);
      if (isNew) {
        expect(movement.kind).toBe("arrived");
        expect(movement.from).toBeNull();
        expect(movement.levelDelta).toBeNull();
        arrivals += 1;
      } else {
        expect(movement.kind).not.toBe("arrived");
        expect(movement.from).not.toBeNull();
      }
    }
    expect(arrivals).toBe(story.counts.arrived);
    expect(arrivals).toBeGreaterThan(0);
  });

  it("marks a transition unknown when either sweep could not read the repository", () => {
    const story = storyFor();
    const readability = buildReadabilityLookup(dataset);
    let unknowns = 0;

    for (const movement of story.movements) {
      if (movement.kind === "arrived") continue;
      const start = readability.at(movement.repositoryId, story.period.startRunId);
      const end = readability.at(movement.repositoryId, story.period.endRunId);
      const blind = start === "unreadable" || end === "unreadable";
      expect(movement.kind === "unknown").toBe(blind);
      if (blind) {
        // An unknown transition carries no direction: reporting one would be
        // inventing movement across a gap we admit we cannot see.
        expect(movement.levelDelta).toBeNull();
        unknowns += 1;
      }
    }
    expect(unknowns).toBe(story.counts.unknown);
    expect(unknowns).toBeGreaterThan(0);
  });

  it("carries the last known stage across an unreadable sweep instead of erasing it", () => {
    const story = storyFor();
    const view = viewFor();
    const timeline = reconstructStageTimeline(dataset, view.repositories, view.asOf);

    let carried = 0;
    for (const movement of story.movements) {
      if (movement.kind !== "unknown") continue;
      if (movement.endReadability !== "unreadable") continue;
      const stages = timeline.stageByRepositoryId.get(movement.repositoryId)!;
      // The reported end stage is the reconstructed one, not a blank.
      expect(movement.to).toBe(stages[story.period.endIndex]);
      if (movement.from !== null && movement.from !== "none") carried += 1;
    }
    expect(carried).toBeGreaterThan(0);
  });

  it("treats a lapse from an enabled stage as a regression", () => {
    const story = storyFor();
    let lapses = 0;
    for (const movement of story.movements) {
      if (movement.kind === "arrived" || movement.kind === "unknown") continue;
      if (movement.to !== "lapsed") continue;
      if (movement.from === "lapsed") {
        expect(movement.kind).toBe("stalled");
      } else {
        expect(movement.kind).toBe("regressed");
        lapses += 1;
      }
    }
    expect(lapses).toBeGreaterThan(0);
  });

  it("gives every comparable transition a direction that matches the ladder", () => {
    const story = storyFor();
    for (const movement of story.movements) {
      if (movement.kind === "arrived" || movement.kind === "unknown") continue;
      const delta = STAGE_LEVEL[movement.to] - STAGE_LEVEL[movement.from!];
      expect(movement.levelDelta).toBe(delta);
      expect(movement.kind).toBe(
        delta > 0 ? "progressed" : delta < 0 ? "regressed" : "stalled",
      );
    }
  });
});

// ---------------------------------------------------------------------------

describe("transition matrix", () => {
  it("accounts for every matched repository exactly once", () => {
    const story = storyFor();
    let cellSum = 0;
    for (const row of MATRIX_ROWS) {
      for (const column of MATRIX_COLUMNS) cellSum += story.matrix.cells[row][column];
    }
    expect(cellSum).toBe(story.matched);
    expect(story.matrix.total).toBe(story.matched);

    const rowSum = MATRIX_ROWS.reduce((sum, row) => sum + story.matrix.rowTotals[row], 0);
    const columnSum = MATRIX_COLUMNS.reduce(
      (sum, column) => sum + story.matrix.columnTotals[column],
      0,
    );
    expect(rowSum).toBe(story.matched);
    expect(columnSum).toBe(story.matched);
  });

  it("places arrivals and unknowns outside the stage block, and nothing else", () => {
    const story = storyFor();
    for (const movement of story.movements) {
      const row = rowOf(movement);
      const column = columnOf(movement);
      const inBlock = row !== "arrived" && row !== "unreadable" && column !== "unreadable";
      expect(inBlock).toBe(movement.kind !== "arrived" && movement.kind !== "unknown");
    }
  });

  it("computes the net change per stage over the comparable set alone", () => {
    const story = storyFor();
    const { matrix } = story;

    expect(matrix.comparable).toBe(
      story.counts.progressed + story.counts.stalled + story.counts.regressed,
    );

    let starts = 0;
    let ends = 0;
    for (const stage of ADOPTION_STAGES) {
      const entry = matrix.netByStage[stage];
      expect(entry.delta).toBe(entry.end - entry.start);
      starts += entry.start;
      ends += entry.end;
    }
    // Both sides count the same population, so the deltas sum to zero — the
    // guarantee that makes "net change" a movement figure rather than growth.
    expect(starts).toBe(matrix.comparable);
    expect(ends).toBe(matrix.comparable);
    expect(
      ADOPTION_STAGES.reduce((sum, stage) => sum + matrix.netByStage[stage].delta, 0),
    ).toBe(0);
  });

  it("is laid out in display order, not ladder order — so position cannot carry direction", () => {
    // The matrix renders rows and columns in ADOPTION_STAGES order for
    // readability, while direction comes from STAGE_LEVEL. Those two orders
    // disagree, which is why the card's copy describes direction by tint and
    // assistive text rather than by "above" and "below" the diagonal.
    const displayed = ADOPTION_STAGES.map((stage) => STAGE_LEVEL[stage]);
    const ascending = [...displayed].sort((a, b) => a - b);
    expect(displayed).not.toEqual(ascending);

    // The concrete case: `lapsed` is the last column but the lowest rung.
    expect(ADOPTION_STAGES.indexOf("lapsed")).toBeGreaterThan(
      ADOPTION_STAGES.indexOf("experimenting"),
    );
    expect(STAGE_LEVEL.lapsed).toBeLessThan(STAGE_LEVEL.experimenting);
  });

  it("puts at least one real regression to the right of the diagonal", () => {
    // Not hypothetical: with the fixed seed the default period contains a
    // transition that renders right of the diagonal and is correctly a
    // regression. Any copy claiming otherwise would be false on screen.
    const story = storyFor();
    const rightOfDiagonal = story.movements.filter(
      (movement) =>
        movement.kind === "regressed" &&
        movement.from !== null &&
        ADOPTION_STAGES.indexOf(movement.to) > ADOPTION_STAGES.indexOf(movement.from),
    );
    expect(rightOfDiagonal.length).toBeGreaterThan(0);
    for (const movement of rightOfDiagonal) expect(movement.to).toBe("lapsed");
  });

  it("counts the diagonal as exactly the stalled repositories", () => {
    const story = storyFor();
    const diagonal = ADOPTION_STAGES.reduce(
      (sum, stage) => sum + story.matrix.cells[stage][stage],
      0,
    );
    expect(diagonal).toBe(story.counts.stalled);
  });
});

// ---------------------------------------------------------------------------

describe("filter semantics", () => {
  it("holds the population fixed when an evidence facet narrows the numerator", () => {
    const base = storyFor();
    const filtered = storyFor({ fam: "cursor" });

    expect(filtered.inScope).toBe(base.inScope);
    expect(filtered.matched).toBeLessThan(base.matched);
    expect(filtered.matched).toBeGreaterThan(0);
    expect(filtered.evidenceFacetActive).toBe(true);
    expect(filtered.matrix.total).toBe(filtered.matched);
    // The story counts the matched set; it never reports it as the whole estate.
    expect(filtered.matched).toBeLessThan(filtered.inScope);
  });

  it("narrows both sets when a repository-level facet is applied", () => {
    const base = storyFor();
    const org = dataset.organizations[0]!;
    const scoped = storyFor({ org: org.id });

    expect(scoped.inScope).toBeLessThan(base.inScope);
    expect(scoped.inScope).toBeGreaterThan(0);
    expect(scoped.evidenceFacetActive).toBe(false);
    expect(scoped.matched).toBe(scoped.inScope);
  });

  it("keeps the period stable across evidence filters", () => {
    const base = storyFor();
    const filtered = storyFor({ fam: "cursor" });
    expect(filtered.period.startDate).toBe(base.period.startDate);
    expect(filtered.period.endDate).toBe(base.period.endDate);
  });

  it("excludes repositories that did not exist yet from a point-in-time story", () => {
    const target = dataset.scanRuns[40]!;
    const story = storyFor({ to: target.startedAt });
    for (const movement of story.movements) {
      const repo = dataset.repositoryById.get(movement.repositoryId)!;
      expect(isBefore(target.startedAt, repo.createdAt)).toBe(false);
    }
    expect(story.inScope).toBeLessThan(storyFor().inScope);
  });

  it("is deterministic for the fixed seed", () => {
    const a = storyFor();
    const b = storyFor();
    expect(a.counts).toEqual(b.counts);
    expect(a.matrix.cells).toEqual(b.matrix.cells);
  });
});
