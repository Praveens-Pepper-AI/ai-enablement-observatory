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

  it("never asks the Ask surface to size what leaves no trace", () => {
    // A suggestion may name the method's blind spots; it must not ask how much
    // invisible adoption there might be. Quantifying what leaves no trace is the
    // one claim this product refuses to make, and a suggestion chip is the
    // easiest place for it to slip back in.
    const suggestions = read("src/components/ask/ask-suggestions.ts");
    const questions = [...suggestions.matchAll(/question:\s*\n?\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(questions.length).toBeGreaterThan(8);
    for (const question of questions) {
      expect(question, `suggestion must not quantify the invisible: "${question}"`).not.toMatch(
        /how much .*(understate|miss|invisible|unseen)|how many .*(never|not) (appear|show|trace)/i,
      );
      expect(question, `suggestion must not ask about people: "${question}"`).not.toMatch(
        /\bdevelopers?\b|\bengineers?\b|\bpeople\b|\bwho (is|are) using\b/i,
      );
    }
  });
});

describe("Ask surface guards", () => {
  /**
   * These pin the properties the concept's honesty and accessibility rest on.
   * They are source tripwires, not behaviour tests — the Vitest environment is
   * `node`, so the rendered behaviour behind each one is browser-verified and
   * recorded in docs/CONCEPTS.md. What they buy is that a future edit removing
   * the construct fails here rather than silently.
   */
  it("never renders a fabricated answer", () => {
    const panel = read("src/components/ask/ask-panel.tsx");
    expect(panel).toContain("Not connected in this concept");
    expect(panel).toContain("nothing was generated");
    // No assistant persona and no generated-text affordance.
    expect(panel).not.toMatch(/\bassistantMessage\b|\bstreaming\b|\bfetch\(/);
  });

  it("keeps submission perceivable without stealing focus", () => {
    const panel = read("src/components/ask/ask-panel.tsx");
    expect(panel).toContain('role="status"');
    expect(panel).toContain('aria-live="polite"');
    // Reveals the newest result by scrolling, never by focusing it.
    expect(panel).toContain('scrollIntoView({ block: "nearest" })');
    expect(panel).not.toMatch(/resultRef\.current\?\.focus\(\)/);
  });

  it("guards Enter against an IME composition", () => {
    // Without this, Enter while composing Japanese, Chinese or Korean text
    // submits a half-finished word instead of committing the candidate.
    expect(read("src/components/ask/ask-panel.tsx")).toContain("nativeEvent.isComposing");
  });

  it("holds panel state above both presentations", () => {
    // Draft, transcript and remit state must survive crossing the breakpoint,
    // so they cannot live in the component the presentations each mount.
    const panel = read("src/components/ask/ask-panel.tsx");
    const context = read("src/components/ask/ask-context.tsx");
    for (const key of ["draft", "asked", "remitOpen"]) {
      expect(context, `${key} belongs to the provider`).toContain(key);
    }
    expect(panel).toContain("useAsk()");
    expect(panel, "panel must not own semantic state").not.toMatch(
      /useState<string\[\]>|useState\(""\)/,
    );
  });

  it("drives both presentations from one breakpoint constant", () => {
    const context = read("src/components/ask/ask-context.tsx");
    expect(context).toContain("export const ASK_SIDECAR_MIN_WIDTH = 1280");
    // The Tailwind classes must agree with it, or two presentations mount at once.
    expect(read("src/components/ask/ask-surface.tsx")).toContain("xl:block");
    expect(read("src/components/ask/ask-bar.tsx")).toContain('"xl:pr-[400px]"');
  });

  it("counts active filters through the canonical parser", () => {
    // A hand-rolled param list would count invalid values and explicit defaults,
    // and disagree with the filter bar's own Reset affordance.
    const panel = read("src/components/ask/ask-panel.tsx");
    expect(panel).toContain("countActiveFilters");
    expect(panel).not.toContain("VIEW_PARAMS");
    const helper = read("src/lib/ask-view.ts");
    expect(helper).toContain("parseFilters");
    expect(helper).toContain("serializeFilters");
  });
});
