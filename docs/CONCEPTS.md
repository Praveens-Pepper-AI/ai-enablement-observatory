# Concept register

Each concept is a separate branch, worktree and port, testing one distinct
executive hypothesis. The stable baseline is never overwritten; a concept is only
started once the previous one is parked, built, served and browser-verified.

All concepts reuse the same deterministic data contract (`DATASET_SEED`,
`DATASET_TODAY`) and the same filter semantics, so their numbers are directly
comparable. Any variation must be justified in that concept's row.

| # | Concept | Branch | Tag | Worktree | Port | Status |
|---|---|---|---|---|---|---|
| 1 | Executive Pulse | `stable/executive-pulse-v1.1` | `executive-pulse-v1.1` | `../AI-Usage-stable` | 4310 | ✅ **parked (current stable)** |
| 2 | Portfolio Compare | `concept/portfolio-compare` | — | `../AI-Usage-portfolio` | 4320 | ⬜ not started |
| 3 | Adoption Story | `concept/adoption-story` | — | `../AI-Usage-story` | 4330 | ⬜ not started |
| 4 | Portfolio Topology *(optional)* | `concept/topology` | — | `../AI-Usage-topology` | 4340 | ⬜ not started |

`main` remains the working branch. `stable/executive-pulse-v1.1` and its tag are
the immutable park point; concept branches are cut from it.

---

## 1 · Executive Pulse — the parked stable baseline

| | |
|---|---|
| **Branch** | `stable/executive-pulse-v1.1` |
| **Tag** | `executive-pulse-v1.1` (annotated) |
| **Code SHA** | code tree identical to `5118fe8f62637521f0d62c8bd8990f413321cf66` — the tag sits one docs-only commit later, so `git diff 5118fe8 executive-pulse-v1.1 -- src/` is empty |
| **Worktree** | `../AI-Usage-stable` (sibling of the repo, isolated `node_modules`) |
| **Port** | 4310 |
| **Status** | Parked. Do not amend, move or force-update. |

### Relationship to `baseline-v1` — read this before using either

`baseline-v1` (`ea7ab47`) is an **earlier, superseded** park point. It was tagged
before two correction passes and **carries known defects**:

- filter popovers opened but the scope copy contradicted the data under
  `?incstale=1`;
- the pace tile implied enablement was falling when it was rising;
- 46px of page-level horizontal overflow on `/repositories` at 390px;
- the skip link left focus on `BODY`, and Escape did not return focus to the row.

`baseline-v1` is kept only as a historical marker of the first verified build. It
is **not** a release candidate and nothing should be cut from it.
**`executive-pulse-v1.1` is the current stable baseline.**

### Hypothesis

An executive needs one honest number and a way to interrogate it. The Overview
answers five questions and nothing else; everything deeper lives one click away
on Trends, Repositories or Methodology.

### Differentiators

- Three stat tiles, not a wall: level, direction, trustworthiness.
- Evidence drill-down to file path, commit SHA, scan run and per-signature caveat.
- Scan coverage treated as a headline figure rather than a footnote.
- Denominator held fixed when evidence facets are applied — filtering to one tool
  answers "how much of the estate carries this", never "100%".

### Verification at the park point

Run inside the parked worktree, not the working copy:

- `npm run verify` — strict typecheck, **54 tests**, production build
- ESLint clean; no console errors or warnings
- Browser pass at 1800px and 390px, light and dark
- Evidence filter applied and reset; fixed-denominator copy confirmed under an
  active facet
- Page-level horizontal overflow 0px at 390px and 430px, with table-local scroll
  and the sticky first column intact
- Skip link focuses `MAIN`; Escape restores focus to the exact row trigger

Screenshots in `docs/screenshots/`.

### Known limitations, carried forward

- Recharts' `ResponsiveContainer` briefly measures zero width during a viewport
  resize, so full-page screenshot capture can catch charts mid-remeasure. Not
  reproducible in normal use; viewport-sized captures are the reliable record.
- Per-repository scan detail is retained for 8 runs only, so point-in-time views
  earlier than that fall back to the latest scan outcome. Stated on screen.
- The Trends tool-mix chart is visually crowded at narrow widths. Recorded,
  non-blocking, deliberately not fixed in the reliability passes.
- Focus and DOM behaviours are guarded by source-level tripwires rather than
  rendered tests; the Vitest environment is `node`. A jsdom or Playwright layer
  is the honest upgrade and is not part of this baseline.

---

## 2 · Portfolio Compare — *not started*

**Hypothesis.** The question an executive actually acts on is not "what is the
rate" but "who is exposed". A portfolio view should surface **whitespace**
(business units with material engineering headcount and near-zero enablement) and
**concentration risk** (enablement resting on a handful of teams, so a
reorganisation would erase the trend).

**Planned differentiators.**
- Business-unit comparison matrix rather than a ranked list.
- Explicit whitespace and concentration measures — new derived metrics, not a
  re-cut of the existing ones.
- Ranking that accounts for denominator size, so a 7-of-11 group cannot outrank
  a 33-of-58 one.

**Why it is a distinct hypothesis.** The baseline can tell you the rate per group.
It cannot tell you that 62% of all enabled repositories sit inside three groups,
which is the finding that changes a decision.

---

## 3 · Adoption Story — *not started*

**Hypothesis.** Adoption is a movement between maturity stages over time, not a
level. The story worth telling is how many repositories progressed, stalled or
regressed, and whether the middle is thickening or hollowing out.

**Planned differentiators.**
- Per-week stage reconstruction (a genuine data-layer extension — today the stage
  is only computed at the window end).
- Stage-transition flows rather than a stacked distribution.
- Acceleration rather than velocity: is the second derivative positive.

**Cost note.** This is the most expensive of the three. Reconstructing stage per
repository per week means folding the observation log 52 times instead of once.
Feasible, but it needs a real implementation rather than a re-skin, and the
Trends page already carries cohort durability — so the bar for "distinct concept"
is higher here than it looks.

---

## 4 · Portfolio Topology — *optional, not started*

**Hypothesis.** Adoption spreads through organisational adjacency, and a
diffusion view would show where it is about to spread next.

**Reservation, recorded before building.** A network view over a group hierarchy
risks being exactly the novelty the simplicity steering warned against, and the
accessible 2D fallback is usually the better artifact than the network itself.
This should only be built if there is a clear argument that it beats a
well-designed adjacency matrix. Otherwise it is decoration with a good story.
