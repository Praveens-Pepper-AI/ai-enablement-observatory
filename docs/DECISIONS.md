# Decisions — AI-Usage

A lightweight, append-only log of consequential choices. Keep entries short.
Newest at the top.

Format:
```
## YYYY-MM-DD — <short title>
**Decision:** what we chose.
**Why:** the reason, in one or two lines.
**Alternatives considered:** what we didn't pick, and why not.
```

---

## 2026-07-28 — Adoption Story parked as `adoption-story-v1`
**Decision:** Branch `stable/adoption-story-v1` and annotated tag
`adoption-story-v1` created at the docs commit whose parent is
`8b9ac20b093611bf638330f630c220cfa829b18f`. No existing ref moved.
`concept/adoption-story` stays checked out in `../AI-Usage-story` and keeps
serving 4330.
**Why two commits:** a document cannot contain the SHA of the commit that
introduces it, so the park refs sit one docs-only commit after the last source
commit. That is not an accident of ordering — it is what makes
`git diff 8b9ac20 adoption-story-v1 -- src/` an empty diff, and an empty diff is
the difference between *claiming* the tag is the verified build and letting a
reviewer check it. Same strategy `executive-pulse-v1.1` used against `5118fe8`.
**Why re-verify rather than re-label:** the concept was already verified at
`8b9ac20`, but a park point is a claim about a build, not about a past session.
The full gate was re-run against a fresh production build — 80 tests, ESLint,
`git diff --check`, all five routes, and a browser pass at both widths covering
the fixed 744 denominator under an evidence facet, Reset, matrix table semantics
and inner scroll, console and overflow. Evidence is in `CONCEPTS.md`.
**Predecessors:** `stable/executive-pulse-v1.1` + tag at `8bd6f1c`,
`stable/portfolio-compare-v1` + `concept/portfolio-compare` + tag at `2b1967a`,
`baseline-v1` at `ea7ab47` — all confirmed unchanged before and after.
**Alternatives considered:** tagging `8b9ac20` directly (rejected — the tag would
then predate the document describing it, so the register would describe a build
the tag does not name); moving `concept/adoption-story` to a stable name
(rejected — the concept branch stays live in the worktree and its tip can move,
which is exactly what a park point must not do).

## 2026-07-28 — The matrix never describes its direction by position
**Decision:** The transition-matrix copy explains direction by tint and per-cell
assistive text. The previous sentence — "the diagonal is the 557 that did not
move; everything above it moved deeper, everything below it moved back" — is
removed, and two guards stop it coming back.
**Why:** Found in independent review, and it was false on screen. The matrix is
laid out in `ADOPTION_STAGES` display order (none, experimenting, active,
embedded, **lapsed**) while direction comes from `STAGE_LEVEL`, where `lapsed`
ranks *below* `none`. So `Experimenting → Lapsed` renders in the last column —
to the **right** of the diagonal — and is correctly classified and tinted as a
regression. The prose contradicted both the tint beside it and the ladder this
concept documents itself. With the fixed seed the default period contains
exactly such a transition, so the claim was wrong about live pixels, not merely
in principle.
**Why not reorder the columns to match the ladder:** putting `Lapsed` first would
make the copy true but the table harder to read — `lapsed` is a terminal state
most rows never reach, and leading with it buries the none → experimenting →
active → embedded progression that the eye should follow. Display order and
ladder order answer different questions; the fix belongs in the copy.
**Guards:** a source guard rejects any "everything above/below" phrasing and
asserts the per-cell `{direction}` assistive text survives; a data test asserts
that display order is *not* ladder order and that at least one real regression
renders right of the diagonal. The copy now also states plainly that Lapsed is
listed last but ranks below No evidence.
**Alternatives considered:** deleting the sentence entirely (rejected — readers
need to know what the diagonal means); keeping the claim and excluding lapsed
from the matrix (rejected — lapses are the most decision-relevant transitions
on the page).

## 2026-07-28 — An unreadable sweep makes a transition *unknown*, never a regression
**Decision:** When a repository's scan at either end of the comparison period
returned `failed`, `skipped` or `partial`, the transition is classified
`unknown`, given no direction, and shown in its own matrix row and column. The
last known stage is still carried forward so the repository does not vanish.
**Why:** A sweep that could not read a repository cannot prove an artifact is
absent. Folding those into "no evidence" would manufacture regressions out of
collector failures — the exact inversion this product exists to prevent. In the
default view this is not a rounding error: **100 of 744** transitions are
unknown, against 60 that progressed. The unknown count being larger than the
movement is the single most decision-relevant fact on the page, so it is a tile,
a row, a column and a paragraph rather than a footnote.
**`partial` is treated as unreadable** on purpose: a truncated tree walk cannot
evaluate content-based signatures, so absence is unprovable. This matches
`computeHeadline`, which already counts `latestScanOutcome !== "ok"` as unscanned.
**Alternatives considered:** Carrying the stage forward and calling the
transition "stalled" (rejected — it asserts something we did not observe, and it
would have hidden 100 repositories inside the stalled count); dropping unreadable
repositories from the matrix (rejected — that shrinks the denominator, which is
the failure mode rule 2 exists to prevent).

## 2026-07-28 — `unrecorded` readability is a third state, not a kind of unknown
**Decision:** Per-repository readability is `readable`, `unreadable` or
`unrecorded`. Only `unreadable` makes a transition unknown; `unrecorded` is
counted and reported separately.
**Why:** Per-repository scan detail is retained for 8 runs
(`SCAN_TARGET_RETENTION_RUNS`). Beyond that we do not know *either way* — which
is a weaker claim than "we could not read it", and collapsing the two would
either overstate our blindness or overstate our knowledge. The default
comparison period is therefore `STORY_DEFAULT_SPAN_SWEEPS = 7`, derived from the
retention constant so it cannot drift: both endpoints sit inside the retained
window, and the default view reports **0** unverified transitions.
**Alternatives considered:** Defaulting the period to the full twelve-month
window (rejected — every transition would be unverifiable at the start, so the
honesty machinery would fire on 100% of rows and mean nothing); treating
`unrecorded` as `readable` (rejected — it quietly upgrades an absence of records
into a positive claim).

## 2026-07-28 — `lapsed` sits *below* `none` on the movement ladder
**Decision:** `lapsed −1 < none 0 < experimenting 1 < active 2 < embedded 3`.
**Why:** A repository that removed every artifact it had is a worse outcome than
one that never configured anything — abandonment rather than absence — so
arriving at `lapsed` from any other state must read as a regression, including
from `none` (a trial that was configured and deleted inside the period). Ranking
`lapsed` above `none`, as the existing sort order does, would have called that
progression.
**Why it is sound:** the one ordering this would get wrong is `lapsed → none`,
which cannot occur: "ever configured" never decreases as time runs forward. That
is asserted by a test over every repository and every sweep, not assumed. The
alternative — a special-case rule bolted onto a plain comparison — was rejected
because a ladder with one exception is a ladder people misread.
**Note:** `filters.ts` keeps its own `STAGE_ORDER` for *sorting the repository
table*, where `lapsed` above `none` is the right reading order. The two rankings
answer different questions and are deliberately not merged.

## 2026-07-28 — A repository entering scope is an arrival, not progression
**Decision:** Repositories created after the start sweep are counted in their own
`arrived` bucket with no starting stage, and occupy their own matrix row.
**Why:** The estate grows during any period. Folding new repositories into
"progressed" would let headcount growth masquerade as maturation — and because
new repositories often arrive already configured, it would flatter the number in
exactly the direction a reader wants to believe. 25 of 744 in the default view.
**Alternatives considered:** Treating an arrival as `none → <stage>` (rejected —
it invents an observation of "no evidence" on a sweep that never looked at the
repository, because it did not exist).

## 2026-07-28 — The net-change line carries no good/bad colour
**Decision:** The per-stage net-change deltas under the transition matrix render
in neutral ink. Only the matrix cells are tinted, by direction along the ladder.
**Why:** Caught in browser review. The first implementation coloured a falling
count red for any stage above zero, so *Experimenting −3* rendered as bad news —
when the matrix directly above showed 22 of those repositories had moved **up**
to Active. A shrinking middle is what maturation looks like. Colour was asserting
a judgement the data did not support.
**Alternatives considered:** Inverting the rule for middle stages (rejected — the
correct sign depends on where they went, which is the matrix's job, not a
tint's); dropping the line (rejected — start-versus-end per stage is the answer
to "is the middle thickening", and the caveat about it summing to zero is what
makes it a movement figure rather than growth).

## 2026-07-28 — Cohort durability removed from Trends rather than left beside the story
**Decision:** The Cohort durability card and `computeCohorts` are deleted. Trends
gains a link to `/story`; *Breadth across groups* goes full width.
**Why:** It was the closest duplicate of the new page, and the transition matrix
strictly dominates it: same question — is adoption deepening or decaying — but
answered with named endpoints, an explicit direction, and unknowns accounted for.
It also drops a defect the cohort card had to caveat, where every repository
already configured before the first sweep piled into the earliest bucket with a
start date nobody ever observed. Keeping both would have been the widget wall the
simplicity steering warned against.
**Alternatives considered:** Keeping the card and adding the story page beside it
(rejected — two answers to one question, and the weaker one is above the fold);
keeping `computeCohorts` unused in the data layer (rejected — dead code that
looks maintained). It had no test coverage, so nothing verified was lost.

## 2026-07-28 — The story is a table, not a Sankey
**Decision:** Stage transitions render as a `<table>` with `scope` on every row
and column header, direction as per-cell assistive text, and totals in a footer.
**Why:** A flow diagram of the same data needs a parallel accessible description
that nobody maintains, cannot be keyboard-traversed cell by cell, and reads worse
at 390px than a table that scrolls inside its own container. The table announces
"Experimenting, Active, 22 progressed" for free. Restrained tints mark direction
visually, and because the direction word is also in the cell, nothing depends on
colour.
**Measured:** page-level horizontal overflow 0px at 1800px and 390px; the matrix
scrolls locally (scrollWidth 760 against a 340px container).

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
