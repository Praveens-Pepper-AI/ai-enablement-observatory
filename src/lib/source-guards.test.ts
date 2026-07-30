import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Source-level regression guards.
 *
 * These are deliberately not behaviour tests. The defects they cover are DOM,
 * CSS and focus behaviours that only a real browser can demonstrate, and this
 * suite runs in a Node environment — asserting them here would be theatre.
 *
 * What they do buy is a tripwire: each one pins the specific construct that was
 * wrong, so a future edit that quietly removes it fails CI instead of silently
 * reintroducing a defect that was only ever caught by hand at 390px. The actual
 * verification is recorded in docs/DECISIONS.md with measured numbers.
 */

const root = join(import.meta.dirname, "..", "..");
const read = (relative: string): string => readFileSync(join(root, relative), "utf8");

const PAGES = [
  "src/app/repositories/page.tsx",
  "src/app/trends/page.tsx",
  "src/app/story/page.tsx",
  "src/app/catalog/page.tsx",
];

describe("horizontal overflow guards", () => {
  it("keeps the table scroller a containing block", () => {
    const primitives = read("src/components/ui/primitives.tsx");
    const scroller = primitives.slice(primitives.indexOf("export function TableScroller"));
    // Without `relative`, absolutely positioned sr-only spans inside the table
    // escape the scroller and widen the document by 46px at 390px.
    expect(scroller).toContain('cn("relative overflow-x-auto"');
  });

  it("routes every wide table through TableScroller rather than a bare div", () => {
    for (const page of PAGES) {
      const source = read(page);
      expect(source).toContain("<TableScroller>");
      expect(source).not.toContain('<div className="overflow-x-auto">');
    }
  });

  it("lets cards shrink below their content minimum inside a grid", () => {
    // `min-width: auto` on a grid item is what stopped `truncate` engaging and
    // pushed the Overview 29px past a 390px viewport.
    expect(read("src/components/ui/primitives.tsx")).toContain('"min-w-0 rounded-card');
    expect(read("src/components/ui/stat.tsx")).toContain('"flex min-w-0 flex-col');
  });
});

describe("keyboard and focus guards", () => {
  it("makes the skip-link target focusable", () => {
    const layout = read("src/app/layout.tsx");
    // Without tabIndex={-1} the fragment jump scrolls but leaves focus on BODY.
    expect(layout).toMatch(/id="main"\s+tabIndex=\{-1\}/);
    expect(layout).toContain('href="#main"');
  });

  it("tags row triggers so the drawer can restore focus to the exact row", () => {
    expect(read("src/components/repos/table-controls.tsx")).toContain(
      "data-repo-trigger={repositoryId}",
    );
    const drawer = read("src/components/repos/evidence-drawer.tsx");
    expect(drawer).toContain("onCloseAutoFocus");
    expect(drawer).toContain("focusRowTrigger");
    // Radix would otherwise restore focus to a node the router has replaced.
    expect(drawer).toContain("event.preventDefault()");
  });

  it("brings the active mobile nav item into view", () => {
    const shell = read("src/components/shell/app-shell.tsx");
    expect(shell).toContain("scrollIntoView");
    // `block: "nearest"` keeps the horizontal scroll from moving the page.
    expect(shell).toContain('block: "nearest"');
  });
});

describe("accessible naming guards", () => {
  it("gives the staleness reset a name distinct from the global Reset", () => {
    const bar = read("src/components/filters/filter-bar.tsx");
    expect(bar).toContain("Reset staleness threshold to ${DEFAULT_STALENESS_DAYS} days");
    // The global control keeps its own, shorter name.
    expect(bar).toContain('title="Clear every filter"');
  });
});

describe("measurement language guards", () => {
  it("never claims usage or productivity in user-facing copy", () => {
    const banned = [
      /developers?\s+used/i,
      /productivity\s+(gain|increase|improvement)/i,
      /how\s+much\s+they\s+use/i,
    ];
    for (const page of [...PAGES, "src/app/page.tsx", "src/components/data/notices.tsx"]) {
      const source = read(page);
      for (const pattern of banned) {
        expect(source, `${page} must not claim usage or productivity`).not.toMatch(pattern);
      }
    }
  });

  it("keeps the synthetic-data disclosure in the shell", () => {
    const shell = read("src/components/shell/app-shell.tsx");
    expect(shell).toContain("Synthetic data");
    expect(shell).toContain("No GitLab instance is connected");
  });
});

describe("transition-matrix copy guards", () => {
  /**
   * The matrix is laid out in ADOPTION_STAGES order while direction comes from
   * STAGE_LEVEL, where `lapsed` ranks below `none`. Any "everything above the
   * diagonal moved deeper" claim is therefore false for every transition into
   * or out of `lapsed` — the defect this guard exists to stop coming back.
   */
  it("never describes the matrix's direction by position", () => {
    const page = read("src/app/story/page.tsx");
    expect(page, "matrix copy must not claim a spatial direction").not.toMatch(
      /everything\s+(above|below|to the left|to the right)/i,
    );
    expect(page).not.toMatch(/(above|below)\s+it\s+moved/i);
  });

  it("keeps per-cell direction as assistive text, so the tint is never the only signal", () => {
    const page = read("src/app/story/page.tsx");
    expect(page).toMatch(/sr-only[^>]*>\s*\{direction\}/);
  });
});
