# Decisions — AI-Usage

A lightweight, append-only log of consequential choices. Keep entries short.
Newest at the top.

Format:
```
## 2026-07-28 — Portfolio Compare parked at `portfolio-compare-v1`
**Decision:** Concept 2 is parked as branch `stable/portfolio-compare-v1` and
annotated tag `portfolio-compare-v1`, both new refs on a docs-only commit whose
`src/` tree is identical to `bd0e197`. `concept/portfolio-compare` keeps its full
history and remains the branch to build on. No existing tag was moved.
**Why:** The concept reached a verified state worth returning to exactly — after
the headroom correction, the doc alignment and a readiness gate. Without an
immutable ref, "the version we demoed" is a moving branch tip.
**Why a branch as well as a tag:** the tag is the anchor; the branch is a
convenience for checking out and serving. The park holds only while
`concept/portfolio-compare` advances and the stable branch does not.
**Identity:** the park commit cannot contain its own SHA, so the doc asserts
code-tree identity against `bd0e197`, proved by an empty
`git diff bd0e197 portfolio-compare-v1 -- src/`.
**Provenance note:** `bd0e197` was authored outside the session that produced the
rest of this branch. It is a docs-only change consistent with the headroom
correction; its `src/` tree is what was verified and served.

## YYYY-MM-DD — <short title>
**Decision:** what we chose.
**Why:** the reason, in one or two lines.
**Alternatives considered:** what we didn't pick, and why not.
```

---

## 2026-07-28 — Headroom excludes unreadable repositories
**Decision:** `readable = total − unscanned`; `headroom = readable − enabled`.
Per unit, `enabled + headroom + unscanned = total`, asserted in tests. `rate`
becomes `enabled / readable`, with `ratePopulation` (`enabled / total`) retained
alongside it. Wilson bounds move onto `readable`.
**Why:** Independent readback caught it. The page caveat said unreadable
repositories were held out as unknown while the arithmetic defined
`headroom = total − enabled`, quietly counting them as opportunity. The copy and
the computation disagreed, and the computation was the one violating the product
rule that a scan failure is unknown, never absence. It overstated the headline
opportunity by 28 repositories (479 → 451).
**Why the interval moved too:** a Wilson interval is about the trials actually
observed. An unreadable repository is not a trial; including it in the
denominator was the same defect one layer down.
**Concentration deliberately unchanged:** its shares are computed over the
*enabled* population, so an unknown never enters the numerator and HHI,
effective units and top-three share were already clean. Only `totalHeadroom` was
affected. Changing the rest would have been churn dressed as a fix.
**Alternatives considered:** Keeping `rate` on the population denominator for
cross-page consistency (rejected — it makes absence of evidence and absence of
observation the same thing; both denominators are now shown instead).

## 2026-07-28 — Portfolio rankings use Wilson bounds, not point estimates
**Decision:** Group strength ranks on the lower bound of a 95% Wilson score
interval; weakness ranks on the upper bound. The point estimate stays visible but
never decides sort order. Groups under 10 in-scope repositories are excluded from
ranked lists entirely.
**Why:** Ranking by rate is what let a 7-of-11 group (63.6%) outrank a 33-of-58
group (56.9%) — the reader is shown a leader we know almost nothing about. The
Wilson lower bound reverses that ordering because it penalises uncertainty, and
it stays well behaved near 0 and 1 where the normal approximation breaks.
**Alternatives considered:** A minimum-size cutoff alone (rejected — it hides
small groups instead of ranking them honestly, and the cutoff becomes arbitrary);
Bayesian shrinkage to the estate mean (rejected — needs a prior to defend, and
Wilson needs nothing beyond the two counts already on screen).

## 2026-07-28 — Whitespace is absolute headroom, not a low rate
**Decision:** The opportunity ranking sorts by `readable − enabled`, with the
rate shown beside it. Repositories the sweep could not fully read remain unknown
and do not become opportunity.
**Why:** Rate alone surfaces tiny laggards. Headroom is inherently
denominator-aware — a 12-repository group cannot hold 54 unconverted readable
repositories — so it points at where a rollout would actually move the
enterprise figure.
**Caveat recorded on the page:** headroom says nothing about whether a group
*should* adopt. Regulated groups may have deliberate reasons, and the measure
does not know that.

## 2026-07-28 — Concentration narrative is computed, never scripted
**Decision:** The concentration notice picks its headline and its risk sentence
from the measured normalised HHI (thresholds 0.15 and 0.35), and reports the
numbers-equivalent as "effectively N of M groups".
**Why:** Caught in browser review. The first version asserted "a reorganisation
in those groups would move the enterprise figure more than anything elsewhere"
regardless of the index — and the measured index was 0.05, meaning enablement is
broadly spread across 30 groups. The copy was claiming a risk the data
contradicted, which is the same class of error as a rate without a denominator.
**Alternatives considered:** Dropping the narrative and showing the index alone
(rejected — an unexplained index is not an executive measure).

## 2026-07-28 — `executive-pulse-v1.1` supersedes `baseline-v1`
**Decision:** The corrected baseline is parked as branch
`stable/executive-pulse-v1.1` and annotated tag `executive-pulse-v1.1`, served
from an isolated worktree at `../AI-Usage-stable` on port 4310. `baseline-v1`
(`ea7ab47`) is left exactly where it is and demoted in the docs to a historical
marker.
**Why:** `baseline-v1` was tagged before two correction passes and carries known
defects — contradictory scope copy under `?incstale=1`, a pace tile that implied
enablement was falling, 46px of page-level overflow at 390px, a skip link that
left focus on `BODY`. Moving the tag would have rewritten history and quietly
changed what an earlier report referred to; leaving it unlabelled would have let
someone cut a concept branch from a known-broken build. Naming the supersession
in `CONCEPTS.md` costs nothing and removes the trap.
**Alternatives considered:** Force-updating `baseline-v1` (rejected — it is
referenced by name in prior reports; moving it makes those reports lie);
deleting it (rejected — it is the honest record of the first verified build).
**Note:** the tag sits one docs-only commit after `5118fe8`, so
`git diff 5118fe8 executive-pulse-v1.1 -- src/` is empty. A doc cannot contain
the SHA of the commit that introduces it, so identity is proved rather than
asserted.

## 2026-07-28 — Table scrollers must be containing blocks
**Decision:** Wide tables go through a `TableScroller` primitive that sets
`relative overflow-x-auto`, never a bare `overflow-x-auto` div.
**Why:** Independent review found 46px of page-level horizontal overflow on
/repositories at 390px (document 436px) and 6px at 430px. Cause: `overflow-x`
only clips descendants whose containing block is inside the scroller. The
table's `sr-only` spans are `position: absolute` with no positioned ancestor, so
they resolved against the initial containing block, escaped the clip, and pushed
the document wide — from spans that are visually hidden. `relative` brings them
under the scroller's clip while leaving them in the accessibility tree.
**Measured:** 390px 436→390 (0px overflow, 0px pan); 430px 436→430. Table-local
scroll (scrollWidth 1142) and the sticky first column both unchanged.
**Alternatives considered:** `contain: paint` (works, but also clips shadows and
creates a stacking context — heavier than needed); `overflow: clip` (does not
fix it, since the escape is a containing-block problem, not a clipping one).

## 2026-07-28 — The skip-link target is focusable
**Decision:** `<main id="main" tabIndex={-1}>` with `outline-none`.
**Why:** Activating "Skip to content" scrolled the region into view but left
focus on `BODY`, so the next Tab returned to the top of the page and the link
did nothing for keyboard users. Verified after: focus lands on `MAIN`.
**Alternatives considered:** A visible focus ring on main (rejected — a 2px
outline around the whole page region is noise; the skip link is the visible cue
and screen readers announce the landmark).

## 2026-07-28 — The evidence drawer restores focus itself
**Decision:** Row triggers carry `data-repo-trigger`; the drawer intercepts
`onCloseAutoFocus` and re-finds the trigger by id across a few frames.
**Why:** The drawer opens from a URL change rather than a `Dialog.Trigger`, and
closing it navigates — so Radix's own restoration targets a node the router has
already replaced. Escape, the close button and an overlay click all now return
focus to the exact row. Verified: Escape on `prj.5479` restores focus to that
row's trigger.

## 2026-07-28 — The mobile nav scrolls its active item into view
**Decision:** `scrollIntoView({ inline: "center", block: "nearest" })` on the
active link.
**Why:** On a direct mobile load of `/catalog` the nav sat at `scrollLeft: 0`
with the current destination clipped off the right edge and nothing indicating
the strip scrolled. Verified: `scrollLeft` 0→83, active item fully within the
nav box, and the partially-scrolled strip is itself the affordance.

## 2026-07-28 — The scope sentence is derived, not written once
**Decision:** The filter bar's plain-language summary comes from
`describeScope(filters)`, a pure function covered by six targeted tests.
**Why:** The sentence was hard-coded to describe the default view, so turning
"include stale" on left it claiming "activity in the last 60 days" while dormant
repositories were on screen directly beneath it — copy contradicting the data it
sat next to. Deriving it means the sentence cannot drift from the state again,
and the tests assert it never promises recency while stale repos are included,
in any archived mode.
**Alternatives considered:** Adding a removable chip for `includeStale`
(rejected — it would duplicate the always-visible switch beside it, and the line
would vanish rather than become correct).

## 2026-07-28 — The pace tile says "Rollout pace", not "Direction"
**Decision:** The velocity tile is labelled *Rollout pace*, the trend arrow moved
off the value and next to the word "Slowing" / "Accelerating" / "Steady", and the
trend line states what happened to the level as well as the pace.
**Why:** A red ↓ immediately left of the number read as "enablement is falling".
It never meant that — it meant the *pace of new enablements* was below the prior
eight weeks while enablement itself rose by 224 over the window. Two different
claims, and the tile was making the wrong one look true at a glance.
**Alternatives considered:** Dropping the arrow entirely (rejected — direction is
the point of the tile); a fourth tile separating pace from level (rejected — the
three-tile hierarchy is deliberate).

## 2026-07-28 — Cards carry `min-w-0` so truncation can actually engage
**Decision:** `Card` and `StatTile` set `min-w-0`.
**Why:** A grid item defaults to `min-width: auto` and refuses to shrink below its
content's min-content width. A `truncate` label inside therefore never engaged —
the card grew to fit "Risk & Compliance Engineering" instead, pushing 29px past a
390px viewport. The fix belongs on the card rather than each call site, because
every future card in a grid inherits the same hazard.
**Alternatives considered:** `min-w-0` on each grid container's children
(rejected — one forgotten instance reintroduces the bug silently).

## 2026-07-27 — Evidence filters narrow the numerator, never the denominator
**Decision:** `applyFilters` returns two sets: `scopeRepositories` (the
population, after repository-level filters only) and `repositories` (the
population after evidence facets — tool family, evidence category, confidence,
adoption stage, removed artifacts). Every rate divides by the population.
**Why:** Found in browser testing. Filtering to Cursor previously reported
"100% enabled", because the only repositories left in view were the ones with
Cursor. That number is worse than useless — it is screenshot-ready
misinformation. With the population held fixed the same click answers the
question actually worth asking: 3.9% of the estate in scope carries Cursor.
**Alternatives considered:** Hiding the rate tile when a facet is active
(rejected — silently removing the headline is confusing); relabelling only
(rejected — the arithmetic was still wrong).

## 2026-07-27 — A point-in-time view excludes repositories that did not exist yet
**Decision:** `applyFilters` drops any repository whose `createdAt` is after the
window end, so the population is the estate *as it stood* on that sweep.
**Why:** Found in browser testing. A view as at 30 Jan 2026 reported 18.0% on the
headline tile and 20.5% on the chart directly beneath it, because the tile divided
by today's 744 repositories while the weekly series divided by the 654 that
existed then. Two different numbers for the same quantity, six inches apart.
**Alternatives considered:** Making the series use today's estate (rejected — it
would understate every historical rate and flatten the curve).

## 2026-07-27 — Executive Overview trimmed from eight blocks to five
**Decision:** Three stat tiles, one trend chart with a stage strip, and two
supporting cards. Scan-failure detail moved to Trends; breadth and movement
merged into one card; the two-paragraph measurement caveat became one line plus
a link to Methodology.
**Why:** Design steering from Shadow after preview: the Overview carried ~60
figures across eight blocks and failed a five-second comprehension test. Depth
had become volume.
**Alternatives considered:** Tabs within the Overview (rejected — hides the
headline behind a click); keeping five tiles (rejected — *Depth* and *Lapsed*
did not change a decision at a glance).

## 2026-07-27 — Contextual signals excluded from the headline rate
**Decision:** `sig.internal.sdk_dependency` (a model SDK in a manifest) and
`sig.governance.ai_policy` (a local policy document) are catalogued, filterable
and shown in the evidence drawer, but never counted toward enablement.
**Why:** An SDK dependency means the team is *building* an AI feature; a policy
document means they wrote one. Neither means a developer tool was configured.
Both would have inflated the headline by a wide margin.
**Alternatives considered:** Dropping them entirely (rejected — leadership asks
about both, and they are cheap to detect honestly).

## 2026-07-27 — `Unattributed` tool family for vendor-neutral evidence
**Decision:** Weak, vendor-ambiguous signals — agent paths in `.gitignore`, an
assistant named in `CONTRIBUTING.md` — get their own family rather than being
attributed to a vendor. Always low confidence, always sorted last in the mix.
**Why:** Attributing an ignored `.claude/` path to a specific vendor would be
the easy lie. A named bucket makes the ambiguity a visible property of the data.
**Alternatives considered:** Attributing by best guess (rejected — unfalsifiable);
dropping them (rejected — they are the only trace some quiet adoption leaves).

## 2026-07-27 — Scan-observed date is kept distinct from commit date
**Decision:** Every observation carries both `observedAt` (the sweep that saw
it) and `commitDate` (from the GitLab commits API). Artifacts already present at
the first sweep are recorded as `added` on that date, with the real commit date
alongside.
**Why:** Otherwise the first sweep looks like a mass-adoption event, and every
cohort analysis inherits that artefact. The drawer shows both so nobody mistakes
"first observed" for "when they started".
**Alternatives considered:** Backdating observations to the commit date
(rejected — it would claim the scanner saw something it did not).

## 2026-07-27 — Stack: Next.js 15 App Router, server-computed aggregates
**Decision:** Next.js 15 + TypeScript strict + Tailwind v4 + Radix + Recharts +
Vitest. Server components compute every aggregate; filter state lives entirely
in URL search params; the client ships no dataset.
**Why:** The dataset is ~2 MB in memory and recomputing a filtered view costs
single-digit milliseconds server-side — far cheaper than shipping it to the
browser. URL-as-state makes every view a shareable link and gives back/forward
for free.
**Alternatives considered:** Client-side store with the full dataset (rejected —
~700 KB payload for no interactivity gain); a database (rejected — the data is
generated, not stored).

## 2026-07-27 — Deterministic seeded generator rather than random fixtures
**Decision:** The whole dataset is a pure function of one seed
(`DATASET_SEED = 20260727`), with a fixed reference date of 2026-07-27.
**Why:** An executive dashboard whose numbers move between reloads cannot be
reviewed, screenshotted or regression-tested.
**Alternatives considered:** A committed JSON fixture (rejected — 2 MB of
unreviewable diff); live random data (rejected — see above).

## 2026-07-27 — Repository rows are not buttons
**Decision:** Table rows keep native `<tr>` semantics with a click handler for
mouse users; the accessible control is a uniquely named button in the first cell.
**Why:** Found in an accessibility-tree audit. `role="button"` on the row erased
the table semantics — a screen-reader user lost every column header and cell
value and gained twenty-five identically named buttons.
**Alternatives considered:** `role="row"` plus `aria-label` (rejected — still
loses cell-level navigation).

## 2026-07-27 — Project scaffolded as a stack-agnostic baseline
**Decision:** Created a clean baseline (README, CLAUDE.md, docs/, .gitignore,
.editorconfig) with no stack committed and no git repo initialized.
**Why:** Purpose isn't locked yet; premature stack choice would waste effort.
Praveen asked for a clean baseline with the git setup deliberately skipped.
**Alternatives considered:** Full framework scaffold (rejected — no scope yet);
`git init` now (deferred — likely won't be versioned per Praveen).
