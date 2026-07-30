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
| 2 | Portfolio Compare | `concept/portfolio-compare` | `portfolio-compare-v1` | `../AI-Usage-portfolio` | 4320 | ✅ parked |
| 3 | Adoption Story | `stable/adoption-story-v1` | `adoption-story-v1` | `../AI-Usage-story` | 4330 | ✅ **parked** |
| 4 | Portfolio Topology *(optional)* | `concept/topology` | — | `../AI-Usage-topology` | 4340 | ⬜ not started |

`main` remains the working branch. `stable/executive-pulse-v1.1` and its tag are
the immutable park point; concept branches are cut from it.

**Ref state at the time Concept 3 was written** (all local; the repository has no
remote, and adding one needs a fresh go from Praveen):

| Ref | Commit |
|---|---|
| `main`, `stable/executive-pulse-v1.1`, tag `executive-pulse-v1.1` | `8bd6f1cad60eb48a7ac9b956d230b5e88071a651` |
| `concept/portfolio-compare`, `stable/portfolio-compare-v1`, tag `portfolio-compare-v1` | `2b1967a896c40c71d843a1e96eefbe55e9cb60bf` |
| `baseline-v1` *(superseded, historical marker only)* | `ea7ab47b33329f3a89842c9ea5124e684c1d12a5` |

Concept 3 was cut from `8bd6f1c` and has not touched any of the refs above.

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

**Hypothesis.** The question an executive actually acts on is not "what is the
rate" but "who is exposed". A portfolio view should surface **whitespace**
(business units with material engineering headcount and near-zero enablement) and
**concentration risk** (enablement resting on a handful of teams, so a
reorganisation would erase the trend).

Parked on `concept/portfolio-compare` / `stable/portfolio-compare-v1`, tag
`portfolio-compare-v1`, at `2b1967a`, served from `../AI-Usage-portfolio` on port
4320. Its own row in that worktree's `CONCEPTS.md` is the authority on what it
delivered; this table records only that it is parked and immutable. Concept 3 was
cut from `8bd6f1c`, not from Concept 2, so the two are siblings rather than a
chain, and neither has been altered by the other.

---

## 3 · Adoption Story — **parked**

| | |
|---|---|
| **Branch** | `stable/adoption-story-v1` |
| **Tag** | `adoption-story-v1` (annotated) |
| **Concept branch** | `concept/adoption-story` (cut from `8bd6f1c`) — stays live at 4330 |
| **Code SHA** | code tree identical to `8b9ac20b093611bf638330f630c220cfa829b18f` — the park refs sit one docs-only commit later, so `git diff 8b9ac20 adoption-story-v1 -- src/` is empty |
| **Worktree** | `../AI-Usage-story` (isolated `node_modules`) |
| **Port** | 4330 (`npm run dev` and `npm start` both point there) |
| **Status** | Parked. Do not amend, move or force-update. |

### The immutable identity, and how it is proved

The park point is the docs commit that introduces this section. Its parent —
`8b9ac20b093611bf638330f630c220cfa829b18f` — is the last commit that touched
`src/`, and it is the build every figure below was measured against.

Two commits, because a document cannot contain the SHA of the commit that
introduces it. The consequence is the check that matters:

```
git diff 8b9ac20 adoption-story-v1 -- src/     # must print nothing
```

An empty diff is what turns "the tag is the verified build" from an assertion
into something a reviewer can run. It is the same strategy
`executive-pulse-v1.1` used against `5118fe8`.

**Predecessors are untouched.** Parking this concept created two new refs and
moved none: `stable/executive-pulse-v1.1` and its tag remain at `8bd6f1c`,
`stable/portfolio-compare-v1`, `concept/portfolio-compare` and tag
`portfolio-compare-v1` remain at `2b1967a`, `baseline-v1` remains at `ea7ab47`.

**Quote this concept by tag or by SHA, never by `concept/adoption-story`** — that
branch stays checked out in the worktree and its tip can still move.

### Hypothesis

Executives act on **evidence-backed movement between maturity stages**, not on
another static rate. The question is which repositories progressed, stalled,
regressed or newly arrived — and, just as importantly, which ones we could not
see well enough to say.

The finding that vindicated the hypothesis is one the baseline cannot express:
over the default seven-sweep period, **60 repositories progressed and 100 have an
unknown transition**. The thing we cannot see is larger than the thing that
moved. That is a governance fact about the collector, and it changes how much
weight the movement figures can carry.

### Differentiators

- **A real transition matrix**, not a stacked distribution — a seven-by-six
  accessible `<table>` whose rows are the stage at the start sweep and columns
  the stage at the end, with `scope` on every header so a screen reader announces
  "Experimenting, Active, 22" without any parallel description.
- **Per-sweep stage reconstruction** in the data layer. `deriveStage` is reused
  unchanged; `story.ts` only replays the observation log to feed it earlier
  inputs, and the reconstruction is tested against the independent point-in-time
  path in `applyFilters` at both the final sweep and an arbitrary earlier one.
- **Unknowns as a first-class row and column**, never folded into absence.
- **Arrivals separated from progression**, so a growing estate can never look
  like a maturing one.
- **Trends lost its nearest duplicate.** The Cohort durability card was removed
  rather than left beside this page — see `DECISIONS.md`.

### Definitions this concept introduces

| Term | Definition |
|---|---|
| **Comparison period** | Two scan sweeps. End = the view's as-of sweep. Start = the `from` filter when set, otherwise `STORY_DEFAULT_SPAN_SWEEPS` (7) back — one less than the 8-run scan-detail retention, so both endpoints have per-repository readability on record. |
| **Configuration ladder** | `lapsed −1 < none 0 < experimenting 1 < active 2 < embedded 3`. `lapsed` sits below `none` because removing configuration is evidence of abandonment rather than absence. Sound only because "ever configured" never decreases, so `lapsed → none` is unreachable — asserted in a test, not assumed. |
| **Progressed / Stalled / Regressed** | Comparable repositories whose ladder level rose, held or fell between the two sweeps. |
| **Arrived** | Created after the start sweep. It has no earlier stage, so it cannot have progressed. |
| **Unknown** | A sweep at one end returned `failed`, `skipped` or `partial` for that repository. The last known stage is carried forward for continuity — a failed read is not a deletion — but the transition is reported as unknown and given no direction. |
| **Readable / unreadable / unrecorded** | Three distinct claims, never merged. `unrecorded` means per-repository scan detail for that sweep is no longer retained: we no longer know either way, which is weaker than "we could not read it" and is counted separately. |
| **Comparable set** | The five-by-five stage block of the matrix: repositories that existed at both ends and were readable at both. The only population the net-change line is computed over, which is why its deltas sum to zero. |

### Deliberately omitted

**Acceleration** — the second derivative of weekly enablement counts. Over counts
in the tens it is noise with a decimal point, it needs a smoothing definition
nobody would read, and it fails a five-second comprehension test. The concept
register originally proposed it; building the page is what settled the argument
against it.

### Verification at this commit

Run inside `../AI-Usage-story`:

- `npm run verify` — strict typecheck, **80 tests** (54 inherited + 26 new), production build
- `npx eslint .` — clean
- All five routes 200 on 4330 while 4310 and 4320 stayed 200 throughout
- Browser pass at 1800px and 390px: page-level horizontal overflow **0px** at
  both, with the matrix scrolling inside its own `TableScroller`
  (scrollWidth 760 against a 340px container at 390px)
- No console messages of any kind
- Skip link focuses `MAIN`; movement rows are links with a visible
  `:focus-visible` outline; matrix cells announce their direction as assistive
  text, so nothing depends on colour
- Evidence filter applied (`?fam=cursor`) and reset: matched fell 744 → 29 while
  every denominator stayed at **744 of 744**; Reset cleared the chip, the URL and
  the notice
- Story → movement link → `/repositories` preserves the active filters and opens
  the evidence drawer on the right repository

Screenshots: `docs/screenshots/30-story-desktop.png`, `31-story-390px.png`.

### Verification re-run at the park gate (2026-07-28)

Parking is not a re-label of an earlier pass, so the whole gate was re-run
against a fresh production build, with the 4330 listener stopped by PID first so
nothing was built under a live server.

| Check | Result |
|---|---|
| `npm run verify` | green — strict typecheck, **80 tests**, production build |
| `npx eslint .` | No issues found |
| `git diff --check` | clean |
| Routes on 4330 | `/` `/trends` `/story` `/repositories` `/catalog` all **200** |
| Executive Pulse 4310 · Portfolio Compare 4320 | **200**, refs and worktrees unchanged |

Browser, against that build:

- **Desktop 1800px, default:** page-level horizontal overflow **0px**; all five
  tiles read *of 744 repositories in scope*; **no console messages**.
- **Matrix as a real table:** `<table>` with a caption, `scope="col"` on every
  column header and `scope="row"` on every row header including the footer
  total. Cells announce direction as assistive text — `47 unchanged`,
  `22 progressed`, `1 regressed`, `2 not readable on the end sweep` — so nothing
  depends on colour. The corrected copy is live and the superseded spatial claim
  is absent from the rendered page.
- **Cursor evidence filter (`?fam=cursor`):** matched set falls to **29** and the
  matrix grand total follows it, while every denominator stays at **744**. The
  facet notice states the held denominator explicitly.
- **Reset:** returns to `/story`, clears the chip and the notice, and restores
  60 / 557 / 2 / 25 / 100 with a grand total of 744.
- **390px:** page overflow **0px** (document 390 against a 390 viewport) with the
  denominator still held at 744; the matrix scrolls inside its own container
  (scrollWidth 760 against a 340px box) and that container is a positioned
  containing block, which is what keeps its visually-hidden spans from widening
  the document. **No console messages.**

### Known limitations, recorded rather than hidden

- **The generator does not suppress observations on a failed scan.** Scan outcome
  and artifact emission are independent in the synthetic data, so an `unknown`
  transition here is an *epistemic* label — "a sweep at this end could not have
  read it" — rather than a data gap that actually occurred. Making the generator
  honour it would change every existing figure and break the cross-concept
  comparability the register requires, so it was left alone and stated instead.
  Against a real GitLab connector the label and the gap would coincide.
- **Readability older than eight sweeps is unrecoverable.** Setting `from` earlier
  than the retention window gives a longer period whose start-side readability
  cannot be verified. The page says so and counts the affected transitions.
- **The default period is seven sweeps, not twelve months.** That is a
  consequence of retention, not a product preference, and the page explains the
  trade rather than silently choosing for the reader.
- **Regressions are rare in this dataset** — 2 over the default period. The card
  is correct and will stay near-empty until a period contains more.
- Focus and DOM behaviours are still guarded by source-level tripwires rather
  than rendered tests; the Vitest environment is `node`. Inherited from the
  baseline and not fixed here.

---

## 4 · Portfolio Topology — *optional, not started*

**Hypothesis.** Adoption spreads through organisational adjacency, and a
diffusion view would show where it is about to spread next.

**Reservation, recorded before building.** A network view over a group hierarchy
risks being exactly the novelty the simplicity steering warned against, and the
accessible 2D fallback is usually the better artifact than the network itself.
This should only be built if there is a clear argument that it beats a
well-designed adjacency matrix. Otherwise it is decoration with a good story.
