# Implementation Plan — AI Enablement Observatory

> **Status:** active · **Started:** 2026-07-27 · **Lead:** AI-Usage (implementation)
> **Product/design lead:** Shadow · **Sponsor:** Praveen

## 0. What we are building

An executive dashboard that reports **repository-visible AI enablement** across a
large GitLab enterprise: how many repositories carry evidence that AI coding tools
have been configured, which tool families, how that is progressing over time, how
broadly it has spread across the group hierarchy, and how much of the estate we
actually managed to scan.

Tonight's build is **dummy-data only**. No GitLab connector. Every field is either
directly available from a documented GitLab REST API v4 endpoint or transparently
derived from one, and the derivation is stated in the Methodology page.

### The honesty constraint (non-negotiable, threaded through the whole UI)

We measure **artifacts in repositories**, not people. The product must never claim:

- that a developer used an AI tool,
- how much they used it,
- that any productivity change occurred.

It may claim: a repository contains a file matching a known AI-tool signature, at a
known path, first seen in a known scan, last seen in a known scan. Every headline
number carries that framing in its label or tooltip.

## 1. Stack (decided 2026-07-27 — see DECISIONS.md)

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 15 App Router + TypeScript (strict) | Server components render heavy aggregates; client islands own interactive filtering |
| Styling | Tailwind CSS v4 | Token-driven, no runtime CSS-in-JS cost |
| Primitives | Radix UI (popover, dialog, tooltip, checkbox, tabs, slider) | Accessibility (focus traps, ARIA) for free |
| Charts | Recharts | Composable, SVG, accessible-enough with explicit labels |
| Data | Deterministic seeded generator, in-repo | Reproducible; identical numbers on every build, no DB |
| Tests | Vitest | Data layer, filter engine, and metrics are the real logic |
| State | URL search params as the single source of truth | Shareable executive links; back/forward works |

## 2. Data model (six separate stores, as briefed)

```
organizations   → top-level GitLab groups
groups          → groups + subgroups, self-referencing parent_id, full_path
repositories    → GitLab projects (archived, visibility, last_activity_at, languages)
signatures      → the detection catalog (pattern → tool family, evidence category)
scan_runs       → one scheduled sweep of the estate
scan_targets    → per-repo outcome of a scan run (ok / partial / failed + reason)
observations    → append-only artifact history (added / updated / removed)
ownership       → repo → team mapping, with a realistic `unknown` share
summaries       → computed; never stored, always derived from the above
```

`observations` is the append-only spine. A repository's **current** artifact set is
the fold of its observation log; "removed" artifacts stay queryable so we can show
churn and lapse honestly.

## 3. Slices (each verified before the next starts)

1. **S1 — Scaffold.** Next.js + TS + Tailwind + lint + test runner. Build green.
2. **S2 — Signature catalog.** The real, sourced list of detectable artifacts per
   tool family, with GitLab API provenance per signature.
3. **S3 — Generator.** Seeded org/group/repo tree; language mix; activity dates;
   archived + stale tails; unknown ownership.
4. **S4 — History + scans.** 12 months of weekly scan runs, artifact add/update/
   remove events, scan failures and partial coverage.
5. **S5 — Filter engine + metrics.** Pure functions, unit-tested, URL-serialized.
6. **S6 — App shell + Overview.**
7. **S7 — Repository Explorer + evidence drill-down.**
8. **S8 — Adoption Trends.**
9. **S9 — Signature Catalog / Methodology.**
10. **S10 — States, a11y, polish.** Loading / empty / error, focus rings, labels,
    tooltips, keyboard paths, reduced-motion.
11. **S11 — Verify.** `tsc`, `vitest`, `next build`, serve, browser walkthrough,
    screenshots.

## 4. Filters (global, URL-persisted, shared across pages)

- Organization / group / subgroup (hierarchical)
- Tool family (Claude Code, Codex/AGENTS.md, Copilot, Cursor, Gemini, MCP/internal, other)
- Adoption stage (none / experimenting / active / embedded / lapsed)
- Date range (scan window)
- Repository status (active / archived)
- Programming language
- Evidence category
- Confidence (high / medium / low)
- Artifact state (current / removed)
- **Staleness threshold** — editable, default 60 days, with an explicit
  "include stale repositories" toggle. Default view **excludes** repositories with
  no push activity in the threshold window, and says so on screen.

## 5. Definition of done for tonight

- [ ] `npm run build` succeeds; `npm test` green; `tsc --noEmit` clean
- [ ] Four pages usable end to end with real interactive filtering
- [ ] Evidence drill-down: repo → artifacts → per-artifact observation history
- [ ] Loading / empty / error states present and reachable
- [ ] Keyboard navigable; visible focus; labelled controls; charts have text alternatives
- [ ] Adoption language audited — no productivity or individual-usage claims anywhere
- [ ] Screenshots captured; local URL returned
