# Concept register

Each concept is a separate branch, worktree and port, testing one distinct
executive hypothesis. The stable baseline is never overwritten; a concept is only
started once the previous one is parked, built, served and browser-verified.

All concepts reuse the same deterministic data contract (`DATASET_SEED`,
`DATASET_TODAY`) and the same filter semantics, so their numbers are directly
comparable. Any variation must be justified in that concept's row.

**Four concepts were built. All four are parked.** Portfolio Topology was
evaluated and not built; it is recorded below the table so it cannot be mistaken
for a pending fifth slot.

| # | Concept | Stable branch | Tag | Worktree | Port | Status |
|---|---|---|---|---|---|---|
| 1 | Executive Pulse | `stable/executive-pulse-v1.1` | `executive-pulse-v1.1` | `../AI-Usage-stable` | 4310 | ✅ **parked (current stable)** |
| 2 | Portfolio Compare | `stable/portfolio-compare-v1` | `portfolio-compare-v1` | `../AI-Usage-portfolio` | 4320 | ✅ parked |
| 3 | Adoption Story | `stable/adoption-story-v1` | `adoption-story-v1` | `../AI-Usage-story` | 4330 | ✅ parked |
| 4 | Ask the Estate | `stable/ask-the-estate-v1` | `ask-the-estate-v1` | `../AI-Usage-ask` | 4350 | ✅ **parked** |

**Evaluated, not built:** Portfolio Topology (§ *Evaluated and not built*, below).
No branch, no worktree, no port. It is not work in progress and not a planned
slot; the reservation recorded against it before any work stands unchallenged.

`main` remains the working branch. `stable/executive-pulse-v1.1` and its tag are
the immutable park point; concept branches are cut from it.

Concepts 2, 3 and 4 were each cut from `8bd6f1c` independently — they are
siblings, not a chain, and none has altered another. Rows 2 and 3 are recorded
here from the other worktrees' own registers; each of those worktrees remains the
authority on what it delivered.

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

*Recorded from `../AI-Usage-portfolio`, which is the authority on what it
delivered. Parked at `2b1967a`, tag `portfolio-compare-v1`. The hypothesis it
was built against is below.*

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

## 3 · Adoption Story — parked

*Recorded from `../AI-Usage-story`, which is the authority on what it delivered.
Parked at `stable/adoption-story-v1` / tag `adoption-story-v1`, commit
`0c2489214ba03b1771f5980c3602b6a5918e46ca`, source SHA `8b9ac20`. The hypothesis
it was built against is below; the planned differentiators are kept as written
beforehand, and that worktree's register records which of them survived contact —
notably that acceleration was dropped, and that unknown transitions turned out to
outnumber the movement.*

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

## Evaluated and not built — Portfolio Topology

*Not a concept slot.* It carries no number because nothing was built: no branch,
no worktree, no port, no code. It is recorded only so a reader knows the option
was considered and argued down rather than forgotten.

**Hypothesis.** Adoption spreads through organisational adjacency, and a
diffusion view would show where it is about to spread next.

**Reservation, recorded before building.** A network view over a group hierarchy
risks being exactly the novelty the simplicity steering warned against, and the
accessible 2D fallback is usually the better artifact than the network itself.
This should only be built if there is a clear argument that it beats a
well-designed adjacency matrix. Otherwise it is decoration with a good story.

**Standing outcome.** No such argument was made, and the four built concepts each
answered a question this one would only have re-asked more decoratively. Treat it
as closed unless someone brings the argument the reservation asks for.

---

## 4 · Ask the Estate — **parked**

| | |
|---|---|
| **Branch** | `stable/ask-the-estate-v1` |
| **Tag** | `ask-the-estate-v1` (annotated) |
| **Concept branch** | `concept/ask-the-estate` (cut from `8bd6f1c`) — stays live at 4350 |
| **Code SHA** | code tree identical to `0c63b76ca9842d420ddfad014d9d0a8918f774b4` — the park refs sit one docs-only commit later, so `git diff 0c63b76 ask-the-estate-v1 -- src/` is empty |
| **Worktree** | `../AI-Usage-ask` (isolated `node_modules`) |
| **Port** | 4350 (`npm run dev` and `npm start` both point there) |
| **Status** | Parked. Do not amend, move or force-update. |

### The immutable identity, and how it is proved

The park point is the docs commit that introduces this section. Its parent —
`0c63b76ca9842d420ddfad014d9d0a8918f774b4` — is the last commit that touched
`src/`, and it is the build every figure below was measured against.

Two commits, because a document cannot contain the SHA of the commit that
introduces it. The consequence is the check that matters:

```
git diff 0c63b76 ask-the-estate-v1 -- src/     # must print nothing
```

An empty diff is what turns "the tag is the verified build" from an assertion
into something a reviewer can run. Same strategy as the three concepts before it.

**Predecessors are untouched.** Parking this concept created two new refs and
moved none: `stable/executive-pulse-v1.1` + tag at `8bd6f1c`,
`stable/portfolio-compare-v1` + `concept/portfolio-compare` + tag at `2b1967a`,
`stable/adoption-story-v1` + tag at `0c24892`, `baseline-v1` at `ea7ab47`,
`main` at `8bd6f1c`.

**Quote this concept by tag or by SHA, never by `concept/ask-the-estate`** — that
branch stays checked out in the worktree and its tip can still move.

### Hypothesis

An executive's next question is rarely the one the dashboard answers. A resident
conversational surface — always present, never modal — would let them ask it in
place, with the page still in front of them.

This concept tests whether that surface can exist in **this** product without
breaking its central promise. The risk is specific: a chat box next to numbers
about AI tooling invites exactly the question this product refuses to answer —
"how much are the developers using it?" So the concept is deliberately
**non-functional**, and most of the design work went into the honesty scaffolding
rather than the chrome.

### Source provenance

Adapted from an internal assistant surface, read as source rather than
copied from the screenshots:

| Source component | What was taken | What changed |
|---|---|---|
| Assistant bar | Floating bottom-centre bar; hairline + overlay shadow; pill proportions; expanded/collapsed states; localStorage collapse key | Status line rebuilt (see below); bar centres on the content column, and shifts again when the sidecar is open |
| Assistant sidecar | Persistent, non-modal right panel as a flex sibling so the page narrows; header identity block; body → composer layout | `sticky` rather than a fixed inner region, because this dashboard scrolls the document; thread drawer and expand control dropped as surface this concept does not need |
| Context card | Context grid + expandable "what it knows" | Fields replaced entirely; the expandable section gained a *could never answer* half |
| Composer | Chips above a rounded input; Enter sends, Shift+Enter newlines; send affordance | Tools/add-context popovers dropped (they imply running ops); send produces an explicit not-connected state |
| Identity glyph | Inset, hairline-ringed `currentColor` tile | Own drawing — repository rows under a lens |
| `web/src/components/shell/app-shell.tsx` | Bar + sidecar composition, and the bottom padding that stops the bar occluding content | Open state lifted into a context, because this shell passes server-rendered children through |

No brand tokens, backend code, icon package or design language came
across. Every colour, radius, shadow and control style is this dashboard's own.

### The non-functional boundary

The one rule: **it must never fabricate an analytical answer.**

- No model runs, no request is made, nothing is queried.
- A question the reader types is echoed back **as their own words**, and the only
  thing that follows is an explicit "Not connected in this concept" notice.
- Suggestion chips populate the composer. They never produce output.
- The bar and the panel both carry a *Concept preview · not connected* status.

A demo that renders a plausible-looking answer becomes a claim someone repeats in
a meeting. That is the failure mode this concept is built to avoid.

### Behaviour

- **Bar** — bottom-centre on every route. Expanded: glyph · name · status line ·
  Ask/Close pill · collapse chevron. Collapsed: a pill that re-expands, persisted
  to `localStorage` so it survives reload and navigation.
- **Status line** — where the source surface reports chat model, breaker and spend today,
  this reports what is actually true: concept preview, synthetic data, and the
  current page. Inventing an operational row would have been the single
  dishonest thing available.
- **≥1280px** — a persistent, non-modal 400px sidecar rendered as a flex sibling
  of the page. The page *narrows*: no scrim, no overlay, every filter and link
  still clickable while a question is composed beside it.
- **<1280px** — a sheet on the same Radix Dialog the evidence drawer uses, giving
  a focus trap, Escape and scroll lock. Full width on a phone; capped at 640px
  and centred above that, because an edge-to-edge sheet at 1152px strands the
  transcript in whitespace. 640px matches the evidence drawer's own cap.
- **Panel state is shared, not per-presentation.** Draft, submitted questions and
  the remit toggle live in the provider, so rotating a tablet or dragging a
  window across 1280px keeps everything; only the composer's *height* is
  recomputed, from the restored draft. Held in the panel component — as the first
  implementation did — every crossing silently discarded what had been typed.
- **Submission is announced.** A polite `role="status"` region reports that the
  question was recorded and nothing was sent, and the newest result is scrolled
  into view without taking focus, so a reader who pressed Enter on a short panel
  is not left wondering whether anything happened.
- **Escape** closes both, and focus returns to the bar's Ask control. On desktop
  the handler is scoped to the panel rather than the document, so it cannot
  swallow the Escape that closes a filter popover — a non-modal panel has no
  claim on keystrokes aimed at the page behind it.
- **Panel content** — identity header, not-connected status, context card
  (data · current page · latest sweep · estate + active-filter count), the
  denominator/unknown semantics in one paragraph, an expandable *What this
  assistant could answer* with a *could never answer* half, empty-state copy,
  page-aware chips, composer.
- URL filters and routes are untouched; the surface reads them and never writes.

### Why "current view" rather than a repository count

The context card names the estate total and how many filters are active, not the
filtered population. That number is computed per page on the server, and printing
a second copy in client chrome invites it to disagree with the figure on screen —
which is precisely the defect this product has already had to fix twice (the
point-in-time headline, and the scope sentence under `?incstale=1`). The estate
total is unambiguous; the filter count describes the slice without re-deriving
its size.

### Why the sidecar starts at 1280px, not 1024px

Arithmetic. At 1024px the fixed sidebar takes 232px and the sidecar 400px,
leaving **392px** of dashboard — narrower than the phone layout, and a
"persistent panel beside your work" that leaves no room for the work has stopped
being the thing it claims to be. At 1280px the same panel leaves 648px, which is
enough for the tiles and charts to stay legible. Both presentations key off one
exported constant, `ASK_SIDECAR_MIN_WIDTH`, so exactly one is ever mounted —
verified at 1024, 1279, 1280.

### Verification at this commit

Run inside `../AI-Usage-ask`:

- `npm run verify` — strict typecheck, **73 tests** (54 inherited + 19 added by
  the revision pass: 12 unit tests for the active-filter count, 7 source guards),
  production build
- `npm run lint` / `npx eslint .` — clean; `git diff --check` clean
- Production build served on 4350 **after** stopping any server on that port;
  never built under a live server
- All four routes 200 on 4350 while 4310, 4320 and 4330 stayed 200 throughout
- **No console messages** at either width, closed or open
- Page-level horizontal overflow **0px** at 1800px and 390px, bar closed, open
  and collapsed
- Desktop open: `main` narrows 1568px → 1168px (exactly the 400px panel), no
  scrim present, and a filter button under the panel's row is still the top
  element at its own coordinates — the page is genuinely interactive
- Bar clears the panel (`bar.right < panel.left`) so it can never cover the
  composer
- Escape → panel closes, `main` restores to 1568px, focus returns to the Ask
  control with a visible focus ring
- Mobile sheet: full width (390px), 86vh, bottom-anchored, scrim present, rest of
  the tree `aria-hidden`, body scroll locked; Escape closes, focus returns, lock
  released
- Collapse persists across navigation and reload (`localStorage` = `1`)
- Chips populate and focus the composer; Send is disabled while empty, and after
  sending shows only the reader's question plus the not-connected notice
- Content is not occluded: at the foot of the page the last content element ends
  at 729px against a bar top of 783px

**Revision pass, verified additionally:**

- Presentation boundary exact: **1024 → sheet**, **1279 → sheet**,
  **1280 → sidecar**; `exactlyOne` presentation mounted at every width
- Crossing 1024 → 1280 with the panel open preserved the draft verbatim, the
  submitted question, and the expanded remit; the composer height was recomputed
  30px → 51px from the restored draft. The reverse crossing preserved them too
- At 1280 `main` is 648px, matching the arithmetic above
- Client-side navigation (Overview → Trends) kept draft, transcript and remit,
  while the chips and context card followed the route
- Live region present as `role="status" aria-live="polite"`, visually hidden, and
  its text changes per submission (`Question 1…` → `Question 2…`) so a repeat
  question still announces
- Newest result revealed by scrolling the panel's own scroller (0 → 636px) with
  the notice fully in view, focus left in the composer, and page scroll unmoved
- IME guard: a synthetic `Enter` with `isComposing: true` did not submit; the
  same key with `isComposing: false` did
- Active-filter count agrees with the filter bar: `?fam=nonsense&arch=active&page=3&sort=stage&dir=desc`
  reads *default view* with no Reset shown; `?fam=cursor,claude_code&incstale=1&q=payments&page=2`
  reads *3 filters active* with Reset shown
- Mobile sheet uses `dvh`, stays bottom-anchored and full width at 390px, with
  the composer clear of the safe-area inset

Screenshots: `docs/screenshots/40-ask-desktop-closed.png`,
`41-ask-desktop-open.png`, `42-ask-390px-closed.png`, `43-ask-390px-sheet.png`,
`44-ask-remit-expanded.png`, `45-ask-1152px-sheet.png`.

### Verification re-run at the park gate (2026-07-28)

Parking is a claim about a build, not about a past session, so the whole gate was
re-run against a fresh production build with the 4350 listener stopped by PID
first — nothing was built under a live server.

| Check | Result |
|---|---|
| `npm run verify` | green — strict typecheck, **73 tests**, production build |
| `npx eslint .` | No issues found |
| `git diff --check` | clean |
| Routes on 4350 | `/` `/trends` `/repositories` `/catalog` all **200** |
| 4310 · 4320 · 4330 | **200**, refs and worktrees unchanged |

Browser, against that build:

- **Bar closed, desktop 1800px:** bar present reading *Ask the estate · Concept
  preview · Synthetic data · Overview*, no panel mounted, `main` 1568px, page
  overflow **0px**.
- **Bar open:** panel is an `<aside>` with `aria-label` and **no `aria-modal`**,
  400px wide; `main` narrows to **1168px**; **no scrim**; the Organisation filter
  is still the top element at its own coordinates, so the dashboard stays
  clickable. Focus moves to the panel's close control.
- **The honesty check.** Submitting *"Which groups have the thinnest evidence?"*
  produced **exactly two items**: the reader's question echoed verbatim, and the
  *Not connected in this concept* notice. No third item, no assistant turn, and
  no numeral or percentage anywhere in the transcript. The polite `role="status"`
  region announced *Question 1 recorded…*, focus stayed in the composer flow, and
  the draft cleared.
- **Breakpoint state preservation**, 1800 → 1000 without a reload: presentation
  switched sidecar → sheet with exactly one mounted, the unsent draft survived
  byte-for-byte, the composer height was recomputed 51px → 30px, the transcript
  and the expanded remit both survived.
- **Sheet modality:** `role="dialog"`, siblings `aria-hidden`, body scroll locked,
  focus inside. Escape closed it, returned focus to the bar's Ask control with a
  visible ring, and released the scroll lock — at both 1000px and 390px.
- **390px, every route:** page overflow **0px** on `/`, `/trends`,
  `/repositories` and `/catalog`; the bar stays within the viewport; the sheet is
  full width, bottom-anchored at 86dvh with the composer clear of the safe-area
  inset. **No console messages** at either width.

### Known limitations

- **Non-functional by design.** Nothing here is evidence the interaction would
  work with a model attached; it is evidence the *surface* fits this product
  without breaking its measurement language.
- **The chips are hand-written, not derived.** They are page-aware but not
  filter-aware — selecting a tool family does not change them. Deriving them
  from live filter state is the obvious next step and is not in this concept.
- **State survives navigation but not reload.** The provider sits in the root
  layout, so the draft and transcript persist across client-side route changes
  while the page-aware chips and context card follow the new route. A full reload
  clears them: nothing here is persisted, and this concept adds no store. *(An
  earlier draft of this document claimed questions cleared on navigation. That
  was wrong, and the corrected behaviour is the better one.)*
- **The desktop Escape handler is panel-scoped**, so Escape with focus in the
  page does not close the panel. Deliberate — see Behaviour — but it is a
  departure from what some readers expect of a side panel.
- **The sidecar is `sticky`, not fixed.** On a page shorter than the viewport it
  behaves identically; on a very long page it stays put as intended. It has not
  been tested against a page whose content is shorter than the panel itself,
  because no route in this dashboard is.
- Focus and DOM behaviours remain guarded by source-level tripwires rather than
  rendered tests; the Vitest environment is `node`. Inherited from the baseline.
