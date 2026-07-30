# Data contract

What fills each table, and the rules that make the resulting numbers true.

`src/lib/types.ts` annotates every field `[GitLab]` (returned by a documented
REST v4 endpoint) or `[derived]` (computed here). That annotation is the contract.
This file explains the parts where a plausible-looking implementation produces a
subtly wrong answer.

---

## The tables

| Table | Filled by | Notes |
|---|---|---|
| `organizations` | `GET /groups` | `division` has **no GitLab source** — see below |
| `groups` | `GET /groups` | `parentId` builds the hierarchy; `depth` is derived |
| `repositories` | `GET /projects` + `/languages` + `/contributors` | Fetch archived ones too |
| `ownership` | CODEOWNERS → group members → unknown | Record which source answered |
| `signatures` | **not fetched** | Static catalogue, versioned in code |
| `scanRuns` | the collector, about itself | One per sweep |
| `scanTargets` | the collector, about each repository | Retained for 8 runs |
| `observations` | the diff engine | **Append-only. Never update or delete a row.** |
| `artifactStates` | `foldObservations()` | Computed. Do not persist as truth |
| `summaries` | `computeSummaries()` | Computed. Do not persist as truth |

The last two are derived on read. You may cache them; you may not treat the cache
as the record. The observation log is the record, and it is the only thing that
lets a point-in-time view be reconstructed — which is what `applyFilters` does
when a `to` date is set, and what the whole Adoption Story page depends on.

---

## The field with no source

```ts
export interface Organization {
  division: string;   // [derived] Business division label maintained outside GitLab
}
```

GitLab has no concept of "Payments Platform belongs to Retail Banking". You need
a mapping supplied from outside — a checked-in file, or a feed from whatever
system of record holds your org structure.

Decide where it comes from before you start, because a stale mapping produces a
dashboard that groups repositories under a division that was reorganised last
quarter, and nothing in the product can detect that.

---

## Scan outcomes

This is where a reasonable-looking collector produces a dishonest dashboard.

| Outcome | Means | Enablement treats it as |
|---|---|---|
| `ok` | Read completely | evidence, or genuine absence of evidence |
| `partial` | Tree truncated, or a needed blob unreadable | **unknown** |
| `failed` | Could not read at all | **unknown** |
| `skipped` | Nothing to read (empty, no default branch) | **unknown** |

`computeHeadline` counts `latestScanOutcome !== "ok"` as unscanned. Anything not
`ok` is therefore reported as *unknown*, never folded into "no evidence".

**Why `partial` counts as unknown.** A truncated tree walk cannot prove a file is
absent. The eight content-based signatures could not be evaluated. Treating that
as "we looked and found nothing" converts a collector limitation into a claim
about a team.

### The failure mode to watch for

A collector that retries until something succeeds, and persists only the success,
fills `scanTargets` with `ok`. Coverage reads 100%. The unknown bucket empties.
The dashboard then asserts that every repository without evidence genuinely has
none — which is precisely the overstatement the product exists to prevent.

Retry transient failures. Persist what the sweep could actually establish.

---

## Observations

Append-only. Each row is a fact about one artifact in one repository at one
sweep, and it is never revised.

| Field | Source |
|---|---|
| `observedAt` | the sweep's date |
| `change` | `added` / `updated` / `removed` / `unchanged` |
| `path` | concrete path from the tree — for a glob signature, the file that actually matched |
| `commitSha` | `GET /projects/:id/repository/commits?path=…` |
| `commitDate` | `committed_date` from the same call |
| `sizeBytes` | blob size; `null` for a removal |

### `observedAt` is not `commitDate`

Two different facts. `observedAt` is when the scanner saw it. `commitDate` is
when a human last touched it. On the first sweep, every artifact is `added` today
with a commit date that may be years old.

Collapse them and the first sweep becomes a mass-adoption event, and every cohort
and transition figure inherits that artefact. The evidence drawer shows both side
by side so nobody mistakes "first observed" for "when they started".

### Never emit `removed` on a scan that was not `ok`

Absence of a match on a scan you could not complete is not evidence of removal.
`foldObservations` carries the last known state forward when no observation
arrives, which is exactly right — the repository keeps its stage and the
transition across the gap is reported as unknown.

Emit a `removed` there and you invent a lapse. Lapses are the most
decision-relevant thing on the Adoption Story page, and a fabricated one sends
someone to ask a team why they abandoned a tool they still have.

---

## Retention

`SCAN_TARGET_RETENTION_RUNS = 8` in `src/lib/types.ts`.

Per-repository `ScanTarget` rows are kept for the most recent 8 runs. Older runs
keep only the aggregate counts on `ScanRun`.

This is not just a storage decision. Readability has **three** states in
`src/lib/story.ts`:

| State | Meaning |
|---|---|
| `readable` | that sweep read it cleanly |
| `unreadable` | that sweep failed, was skipped, or truncated |
| `unrecorded` | detail for that sweep is no longer retained |

`unrecorded` is a weaker claim than `unreadable` — we no longer know either way —
and the two are never merged. The Adoption Story page's default comparison window
is derived from this constant so both endpoints have readability on record.

Change the retention and that default window moves with it. They are wired to the
same constant deliberately.

---

## Stage derivation

`deriveStage` in `src/lib/derive.ts`, computed from artifacts and their revision
history alone:

| Stage | Rule |
|---|---|
| `none` | no enablement artifact ever observed |
| `lapsed` | artifacts were observed, none are present now |
| `experimenting` | present, but not meeting the bars below |
| `active` | a high-confidence artifact, revised at least once or joined by a second |
| `embedded` | two families or a deep category, ≥3 artifacts, ≥2 revisions |

You do not implement this. It is called for you. It is documented here so you
understand what your `updated` observations feed: **revision count is a
maintenance signal, not a usage signal.** A file edited three times says somebody
came back to it. It says nothing about how often anyone ran the tool.

---

## What the model cannot hold

There is no per-developer table, no seat data, no telemetry, no commit
authorship. This is by design, not omission.

If a requirement arrives that needs one of those, the honest answer is that this
data model cannot express it — not that it could be approximated from committer
counts or file churn. Both of those are person-level inferences dressed as
repository facts.
