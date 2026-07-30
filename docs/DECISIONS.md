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

## 2026-07-28 — Ask the Estate parked, and the programme counts four concepts
**Decision:** Branch `stable/ask-the-estate-v1` and annotated tag
`ask-the-estate-v1` created at the docs commit whose parent is
`0c63b76ca9842d420ddfad014d9d0a8918f774b4`. No existing ref moved.
`concept/ask-the-estate` stays checked out in `../AI-Usage-ask` serving 4350.
The register now counts **four built concepts**, all parked: Executive Pulse,
Portfolio Compare, Adoption Story, Ask the Estate.
**Why two commits:** a document cannot contain the SHA of the commit that
introduces it, so the park refs sit one docs-only commit after the last source
commit. That is what makes `git diff 0c63b76 ask-the-estate-v1 -- src/` empty,
and an empty diff is the difference between *claiming* the tag is the verified
build and letting a reviewer check it.
**Why re-verify rather than re-label:** a park point is a claim about a build.
The full gate was re-run against a fresh production build, including the two
things this concept could most easily get wrong — that submitting a question
renders the reader's words and an explicit not-connected notice and *nothing
else*, and that the sidecar leaves the dashboard genuinely clickable. Evidence in
`CONCEPTS.md`.

**On Portfolio Topology.** It is recorded as *evaluated and not built*, outside
the numbering, rather than as a fifth slot — no branch, no worktree, no port, no
code. Stated precisely, because it was never formally rejected: a reservation was
recorded against it *before* any work, arguing that a network view over a group
hierarchy is the novelty the simplicity steering warned against and that the
accessible 2D fallback is usually the better artifact. Nobody brought the
counter-argument that reservation asks for, and the four built concepts each
answered a question Topology would only have re-asked more decoratively. So it is
closed rather than pending — but closed by an argument nobody contested, which is
a weaker thing than a decision, and the register says so rather than minuting a
ruling that was never made.
**Alternatives considered:** recording it as "rejected" (rejected — it overstates
what happened; no one ruled on it); leaving it numbered as concept 4 (rejected —
a numbered slot with a port reserved reads as work in progress, which is exactly
the misreading this entry exists to prevent).

## 2026-07-28 — Panel state lives above both presentations
**Decision:** Draft, submitted questions and the remit toggle moved from
`AskPanel` into `AskProvider`. The panel component owns only refs and layout.
**Why:** Quality review, and it was a real defect. The sidecar and the sheet each
mount their own `AskPanel`, so crossing the breakpoint — rotating a tablet,
dragging a window — unmounted one and mounted the other, silently discarding
whatever had been typed. Losing a half-written question to a rotation is the kind
of thing a reader blames themselves for. Verified: crossing 1024 → 1280 with a
draft, a submitted question and an expanded remit preserved all three, with the
composer's height recomputed (30px → 51px) from the restored draft.
**Consequence worth recording:** because the provider sits in the root layout,
state now survives client-side route navigation too — open on Overview, type,
move to Repositories, and the draft is still there while the chips and context
card follow the new route. `CONCEPTS.md` previously claimed the opposite; that
claim was wrong and has been corrected rather than left as an understatement.
**Alternatives considered:** rendering one panel and re-parenting it (rejected —
React has no portal-preserving move between a flex child and a Dialog portal
without remounting); persisting to `sessionStorage` (rejected — solves reload,
which is not the reported problem, and adds a store this concept does not want).

## 2026-07-28 — The persistent sidecar starts at 1280px, not 1024px
**Decision:** `ASK_SIDECAR_MIN_WIDTH = 1280`. Below it, the sheet.
**Why:** Arithmetic. At 1024px the fixed sidebar takes 232px and the sidecar
400px, leaving **392px** of dashboard — narrower than the phone layout. A
persistent panel that leaves no room for the work beside it has stopped being the
thing it claims to be, and the whole argument for a non-modal sidecar is that you
keep working while it is open. At 1280px the same panel leaves 648px.
**How it is kept honest:** one exported constant drives the media query, and the
Tailwind classes (`xl:block`, `xl:pr-[400px]`) are pinned to it by a source guard,
because a mismatch would mount both presentations at once.
**Also:** the sheet is now capped at 640px and centred rather than edge-to-edge.
Full width is right on a phone; at 1152px it stretched the composer across most
of a laptop screen and stranded the transcript in whitespace. 640px matches the
evidence drawer's existing cap.
**Verified:** 1024 → sheet, 1279 → sheet, 1280 → sidecar, exactly one mounted at
each.

## 2026-07-28 — Submitting a question is announced, not just rendered
**Decision:** A visually-hidden `role="status" aria-live="polite"` region reports
that the question was recorded and nothing was sent. The newest result is
scrolled into view with `block: "nearest"`, and focus stays in the composer.
**Why:** Focus deliberately does not move on submit, and on a short panel the
notice lands below the fold — so for a screen-reader user, and for anyone on a
laptop with the remit expanded, pressing Enter produced no perceptible change at
all. The announcement carries the count (`Question 2 recorded…`) because an
identical string does not re-announce, and a reader asking a second question
would otherwise hear silence.
**Why not focus the result:** moving focus to a notice steals it from the
composer mid-thought and makes a keyboard user tab back to continue. Scrolling
shows it; focus stays where the work is.

## 2026-07-28 — The active-filter count goes through the canonical parser
**Decision:** `countActiveFilters` runs the URL through
`parseFilters` → `serializeFilters` and counts what survives, exactly as
`hasActiveFilters` does. The hand-rolled `VIEW_PARAMS` list is gone.
**Why:** The list counted raw param presence, so `?fam=nonsense` (invalid, parsed
away) and `?arch=active` (an explicitly-written default) both read as "1 filter
active" while the filter bar's Reset correctly showed the view as unfiltered.
Two parts of the same screen disagreeing about whether a view is filtered is the
same class of defect as the point-in-time headline. Now unit-tested — including
a case that asserts the count agrees with `hasActiveFilters` across nine URLs.
**Also fixed in the same pass:** Enter is guarded against IME composition via
`nativeEvent.isComposing`, so committing a Japanese, Chinese or Korean candidate
no longer sends a half-finished word; and a catalogue suggestion that asked "how
much might that understate the estate" was made qualitative, because asking the
assistant to size activity that leaves no trace is the one claim this product
refuses to make.

## 2026-07-28 — The Ask concept never fabricates an answer
**Decision:** Sending a question renders the reader's own words back, followed by
an explicit "Not connected in this concept" notice. No assistant persona, no
generated text, no placeholder analysis. Suggestion chips populate the composer
and nothing else.
**Why:** A chat surface beside numbers about AI tooling is the single most likely
place for this product to start implying something it cannot measure. A concept
that renders a plausible-looking answer stops being a demo the moment someone
screenshots it — the sentence outlives the caveat, and "the dashboard said" is
how a made-up figure enters a meeting. Echoing the question is honest (they did
type it) and demonstrates the whole interaction; everything after it is a
statement about our own limits.
**Alternatives considered:** A canned answer drawn from real page data (rejected
— it would be correct today and wrong the moment a filter changed, and it teaches
readers to trust a surface that cannot maintain that contract); a fully disabled
Send (rejected — the task allowed it, but a dead button demonstrates nothing
about the interaction being tested).

## 2026-07-28 — The Ask panel narrows the page instead of covering it
**Decision:** On desktop the panel is a non-modal `<aside>` rendered as a flex
sibling of the content column, so opening it narrows the dashboard. No scrim, no
overlay, no `aria-modal`. Below 1024px it becomes a modal sheet on the same Radix
Dialog the evidence drawer uses.
**Why:** The point of a *resident* surface is that you keep working while it is
open — you ask about the chart you are looking at. A modal would cover the thing
the question is about. Measured: `main` narrows 1568px → 1168px, exactly the
400px panel, and a filter button beside the panel is still the top element at its
own coordinates. The mobile exception is not a compromise but the same principle:
a 400px sidecar against a 390px viewport leaves nothing to keep working on, so
there the covering surface is the honest one, and it takes the focus trap,
Escape and scroll lock that a covering surface owes the reader.
**Alternatives considered:** One modal at all widths (rejected — kills the
premise); one non-modal panel at all widths (rejected — unusable at 390px);
hand-rolling a focus trap for the sheet (rejected — Radix is already a dependency
and already does this correctly for the evidence drawer).

## 2026-07-28 — Escape is scoped to the Ask panel, not the document
**Decision:** On desktop the Escape handler lives on the panel container. Escape
closes the panel when focus is inside it, and focus returns to the bar's Ask
control.
**Why:** A document-level handler would also fire while a filter popover is open,
so one Escape would close both. A non-modal panel has no claim on keystrokes
aimed at the page behind it — that is what makes it non-modal. Focus is moved
into the panel on open, so Escape works immediately without the global listener.
**Edge case handled:** the bar can be collapsed while the panel is open, which
swaps the Ask control for the expand pill. Focusing the detached node would drop
focus to `<body>` and strand a keyboard user at the top of the document, so the
return falls back to whichever control the bar is currently showing.

## 2026-07-28 — The Ask bar reports what is true, not what the source surface reports
**Decision:** The bar's status line reads *Concept preview · Synthetic data ·
&lt;current page&gt;*, replacing the source surface's chat model · breaker · spend today.
The context card names the estate total and how many filters are active rather
than the filtered population.
**Why:** Two separate honesty problems. Keeping an operational row would have
meant inventing a model name and a spend figure — the one genuinely dishonest
thing available in a non-functional concept. And printing a filtered repository
count in client chrome invites it to disagree with the figure on screen, which is
exactly the defect this product has already fixed twice (the point-in-time
headline, and the scope sentence under `?incstale=1`). The estate total is
unambiguous; the filter count describes the slice without re-deriving its size.
**Alternatives considered:** Plumbing the server-computed scope count into the
shell (rejected for this concept — it couples client chrome to every page's
aggregate for a number the page already shows a few inches away).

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
