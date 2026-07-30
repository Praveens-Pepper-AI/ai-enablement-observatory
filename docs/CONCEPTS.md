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
| 2 | Portfolio Compare | `stable/portfolio-compare-v1` | `portfolio-compare-v1` | `../AI-Usage-portfolio` | 4320 | ✅ **parked** |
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

## 2 · Portfolio Compare — parked

| | |
|---|---|
| **Stable branch** | `stable/portfolio-compare-v1` |
| **Tag** | `portfolio-compare-v1` (annotated) |
| **Working branch** | `concept/portfolio-compare` — history preserved, still the branch to build on |
| **Cut from** | `executive-pulse-v1.1` (`8bd6f1c`) — the stable Executive Pulse park point, untouched |
| **Code SHA** | code tree identical to `bd0e19734c25366610c31a3087b7a11ca51cb1d1`; the tag sits one docs-only commit later, so `git diff bd0e197 portfolio-compare-v1 -- src/` is empty |
| **Worktree** | `../AI-Usage-portfolio` (isolated `node_modules`) |
| **Port / URL** | 4320 — http://localhost:4320 |
| **Status** | **Parked. Do not amend, move or force-update.** A concept park point, not a release candidate. |

**SHA identity, honestly.** A commit cannot contain its own SHA, so this document
names the tag and asserts *code-tree identity* against `bd0e197` rather than an
impossible self-reference. The claim is falsifiable: `git diff bd0e197
portfolio-compare-v1 -- src/` returns nothing. The park commit's own full SHA is
reported in the build record, and `git rev-parse portfolio-compare-v1^{commit}`
is the authority.

**Relationship to Executive Pulse.** `executive-pulse-v1.1` remains the current
stable baseline of the product. `portfolio-compare-v1` parks an *exploration*
built on top of it — the two are siblings, not a succession. Nothing here
supersedes the baseline.

**Durability.** The park holds only while `concept/portfolio-compare` advances
and `stable/portfolio-compare-v1` does not. The tag is the real anchor; the
branch is a convenience for checking out and serving.

### Hypothesis

The actionable executive question is not only the estate rate but **where the
unconverted estate sits** and **how much of today's enablement rests on a few
groups**. The Overview can tell you the rate per group; it cannot tell you which
group holds 54 unconverted readable repositories, or whether the trend would
survive a reorganisation.

### Differentiators over the baseline

- **Whitespace ranked by absolute headroom**, not by rate. A 12-repository group
  at 8% is a rounding error; `trading-systems` holds 54 unconverted readable
  repositories and is where a rollout moves the enterprise number.
- **Wilson score intervals** on every group rate. Strength ranks on the *lower*
  bound, weakness on the *upper* bound, so a small denominator cannot win either
  list on noise — the defect that let 7-of-11 outrank 33-of-58.
- **Concentration as an effective group count** (numbers-equivalent of a
  normalised Herfindahl index), which reads as "enablement is spread across N
  groups' worth" rather than as an opaque index value.
- **Interpretation follows the measurement.** The concentration narrative is
  computed from the index, not scripted — at 0.05 it says enablement is broadly
  spread rather than asserting fragility the data contradicts.
- **Representation gap** per unit: share of enabled minus share of estate, so a
  unit punching above or below its size is visible directly.
- **The comparison is a real `<table>`** with a caption and row headers, so the
  screen-reader experience is the artifact rather than a fallback.

### Demotion, so this is one slice and not a widget wall

The Overview's "Where it stands, and where it moved" card dropped from an
eight-row per-group list to the top three plus a link into Portfolio Compare.
The detailed cut now has a proper home, so carrying both was duplication.

### Metric definitions

| Measure | Definition | Denominator |
|---|---|---|
| `readable` | in scope − not fully read | the unit's in-scope repositories |
| `headroom` | readable − enabled | readable repositories only — unknowns excluded |
| `rate` | enabled ÷ readable | readable repositories |
| `ratePopulation` | enabled ÷ in scope | the full population |
| `rateLower` / `rateUpper` | Wilson 95% interval on `rate` | readable repositories — an unread repo is not a trial |
| `shareOfEnabled` | unit enabled ÷ all enabled in scope | the enabled population |
| `representationGap` | shareOfEnabled − shareOfEstate | both stated on the row |
| `hhiNormalised` | (Σ share² − 1/n) ÷ (1 − 1/n) | shares of the enabled population |
| `effectiveUnits` | 1 ÷ Σ share² | as above |

All derived; none supplied by GitLab. Every one is labelled as derived on screen.

### Verification

`npm run verify` in the worktree: strict typecheck, **76 tests** (54 inherited
from the baseline, 22 added for Wilson behaviour, whitespace ordering,
concentration invariants and the readable/unknown partition), production build.
ESLint clean, no console errors or warnings. All five routes 200 on 4320.
Desktop and 390px: 0px document overflow, matrix scrolls inside its
own container, active nav item visible, core filter applied and reset with the
denominator held at the full in-scope population.

### Known limitations

- Concentration is measured over second-level groups; the choice of level
  changes the index, and the page states which level it used.
- The minimum rankable size (10 repositories) is a judgement call, stated on the
  card. Below it a Wilson bound is still correct but too wide to act on.
- Whitespace says nothing about whether a group *should* adopt — only that it
  has not. Regulated groups may have deliberate reasons.
- Headroom is a **floor**: repositories the sweep could not read are excluded, so
  the true unconverted estate is at least the figure shown and possibly larger.
- Concentration is unaffected by unreadable repositories, because its shares are
  taken over the enabled population. Population semantics are unchanged.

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
