import { describe, expect, it } from "vitest";

import { countActiveFilters, describeActiveFilters, toSearchParamsInput } from "./ask-view";
import { DEFAULT_FILTERS, hasActiveFilters, parseFilters } from "./filters";

const count = (query: string): number => countActiveFilters(new URLSearchParams(query));

describe("active-filter count", () => {
  it("counts nothing on the default view", () => {
    expect(count("")).toBe(0);
    expect(describeActiveFilters(0)).toBe("default view");
  });

  it("counts a real filter", () => {
    expect(count("fam=cursor")).toBe(1);
    expect(describeActiveFilters(1)).toBe("1 filter active");
  });

  it("counts each distinct filter once, however many values it carries", () => {
    // One facet with three values is still one filter narrowing the view.
    expect(count("fam=cursor,claude_code,copilot")).toBe(1);
    expect(count("fam=cursor&org=org.1&q=payments")).toBe(3);
    expect(describeActiveFilters(3)).toBe("3 filters active");
  });

  it("does not count a value that is invalid for its facet", () => {
    // `restrict` drops it during parsing, so it never narrows anything — and a
    // panel claiming "1 filter active" over a URL that filters nothing would be
    // describing a view that does not exist.
    expect(count("fam=nonsense")).toBe(0);
    expect(count("stage=not-a-stage&conf=vague")).toBe(0);
    expect(count("fam=nonsense&org=org.1")).toBe(1);
  });

  it("does not count a filter explicitly written at its default", () => {
    expect(count("arch=active")).toBe(0);
    expect(count("art=current")).toBe(0);
    expect(count("own=any&scan=any")).toBe(0);
    expect(count(`stale=${DEFAULT_FILTERS.stalenessDays}`)).toBe(0);
  });

  it("counts a non-default value of the same params", () => {
    expect(count("arch=archived")).toBe(1);
    expect(count("incstale=1")).toBe(1);
    expect(count("stale=30")).toBe(1);
  });

  it("ignores presentation-only params", () => {
    expect(count("page=3")).toBe(0);
    expect(count("sort=stage&dir=desc")).toBe(0);
    expect(count("page=2&sort=activity&dir=desc&fam=cursor")).toBe(1);
  });

  it("ignores the evidence drawer's selection, which is not a filter", () => {
    expect(count("repo=prj.4863")).toBe(0);
    expect(count("repo=prj.4863&fam=cursor")).toBe(1);
  });

  it("ignores an empty value", () => {
    expect(count("q=")).toBe(0);
    expect(count("fam=")).toBe(0);
  });

  it("agrees with the filter bar's own idea of an active view", () => {
    // The panel must never claim a view is filtered while Reset says it is not.
    const queries = [
      "",
      "fam=cursor",
      "arch=active",
      "fam=nonsense",
      "page=4",
      "sort=stage&dir=desc",
      "incstale=1",
      "repo=prj.4863",
      "q=payments&conf=high",
    ];
    for (const query of queries) {
      const filters = parseFilters(toSearchParamsInput(new URLSearchParams(query)));
      expect(count(query) > 0, `"${query}" must agree with hasActiveFilters`).toBe(
        hasActiveFilters(filters),
      );
    }
  });
});

describe("search-param conversion", () => {
  it("preserves repeated keys as an array", () => {
    const input = toSearchParamsInput(new URLSearchParams("fam=cursor&fam=gemini"));
    expect(input.fam).toEqual(["cursor", "gemini"]);
    // And the parser still reads both, so the count stays at one facet.
    expect(count("fam=cursor&fam=gemini")).toBe(1);
    expect(parseFilters(input).families).toEqual(["cursor", "gemini"]);
  });

  it("passes a single value through as a string", () => {
    expect(toSearchParamsInput(new URLSearchParams("q=payments")).q).toBe("payments");
  });
});
