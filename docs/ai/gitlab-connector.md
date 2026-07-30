# Building the GitLab connector

How to make one sweep of a real GitLab estate produce the observation log this
application already knows how to read.

Prerequisite: `README.md` in this folder, and `data-contract.md`.

---

## What a sweep is

One sweep walks every repository the token can see, records what it found, and
records what it could not read. It produces three things:

```
one sweep ──► 1 ScanRun          (what the sweep itself did)
          ──► N ScanTargets      (per repository: ok / partial / failed / skipped)
          ──► M Observations     (per artifact that changed: added/updated/removed)
```

Everything else in the product is computed from those by code you are not
touching. Get the sweep right and the dashboard is correct by construction.

**Cadence:** weekly. Configuration files do not change daily, and the retention
window (8 runs of per-repository detail) is sized in sweeps, not days. Running
hourly multiplies cost and shortens your provable history to a third of a week.

---

## Module layout

Build under `src/lib/connect/`:

| Module | Responsibility |
|---|---|
| `gitlab.ts` | Authenticated client. Pagination, rate-limit backoff, per-request timeout, typed errors. Nothing domain-specific. |
| `estate.ts` | `GET /groups` + `GET /projects` → `Organization[]`, `Group[]`, `Repository[]` |
| `evidence.ts` | Per repository: fetch the tree, fetch only the blobs a signature needs, return matched artifacts |
| `match.ts` | The five detection methods. Pure functions, no I/O — unit-test this hard |
| `diff.ts` | Previous `ArtifactState[]` + current matches → `ArtifactObservation[]` |
| `store.ts` | Persistence. Read the previous sweep's states, append this sweep's rows |
| `sweep.ts` | Orchestrator. Runs one sweep end to end and writes the `ScanRun` |

Keep `match.ts` free of network calls. It is the only part of the connector whose
correctness you can prove cheaply, and it is where the subtle bugs live.

---

## Step 1 — Enumerate the estate

```
GET /groups?all_available=true&per_page=100          → Organization[] + Group[]
GET /projects?membership=true&per_page=100           → Repository[]
     &archived=<both>&order_by=id&sort=asc&pagination=keyset
```

Use **keyset pagination** (`pagination=keyset`), not `page=N`. Offset pagination
degrades badly past a few thousand projects and GitLab may refuse it outright on
large instances.

Map `parent_id` to build the group hierarchy. `Group.depth` is derived: 0 for
top-level, incrementing per ancestor. The application's group facet relies on
`groupAncestorsById`, which `indexDataset()` computes from `parentId` — you only
need to supply the parent link correctly.

**Archived repositories must be fetched, not filtered away.** The product has an
archived facet and defaults to excluding them; that is a *view* decision made in
`filters.ts`. If you drop them at collection time the user's "include archived"
control silently does nothing.

Two per-repository extras, both slow-changing:

```
GET /projects/:id/languages                          → languages[]
GET /projects/:id/repository/contributors            → contributorCount
```

Fetch these monthly rather than weekly if you need to cut cost. They feed a facet
and a column, not the headline.

---

## Step 2 — Ownership

Try in order, and record which one answered:

1. `GET /projects/:id/repository/files/CODEOWNERS/raw` (also check `.gitlab/CODEOWNERS`, `docs/CODEOWNERS`) → `source: "codeowners"`
2. `GET /groups/:id/members` → `source: "group_membership"`
3. Neither → `source: "unknown"`, `teamName: null`

Do not invent an owner from the most frequent committer. That is a person-level
inference, and the product does not make those.

A realistic estate leaves 10–35% unresolved. If your number is far below that,
check you are not falling through to a group owner that owns everything.

---

## Step 3 — Detect evidence

This is the expensive part, and it splits cleanly.

**19 of 27 signatures need only the file tree.**

```
GET /projects/:id/repository/tree?recursive=true&per_page=100&ref=<default_branch>
```

One call per repository (plus pagination). Match `path_exact` and `path_glob`
signatures against the returned paths and you are done — you never open the file.

**8 signatures need the file's contents.**

```
GET /projects/:id/repository/files/<url-encoded-path>/raw?ref=<default_branch>
```

Only fetch a blob when the tree showed the candidate file exists **and** a
signature actually needs to look inside it. The candidates are `.claude/settings.json`,
`.vscode/settings.json`, `.mcp.json`, `.gitlab-ci.yml`, `.gitignore`,
`CONTRIBUTING.md`, and the stack's dependency manifest. See
`signature-endpoint-map.md` for the exact list and what to look for in each.

Path encoding is the classic mistake: `/` becomes `%2F` in the file path segment.
`.claude/settings.json` is requested as `.claude%2Fsettings.json`.

### The five detection methods

| Method | Input | Implementation note |
|---|---|---|
| `path_exact` | tree paths | Exact string match on the full path |
| `path_glob` | tree paths | Glob against the pattern. `**/AGENTS.md` must match nested but the root file belongs to `sig.codex.agents_md` — do not double-count |
| `file_key` | blob contents | Parse, then look for the key named in `matchDetail`. Parse — do not substring-match, or a key inside a comment or an unrelated string counts |
| `dependency_name` | blob contents | Parse the manifest and look in the declared dependency sections only |
| `ci_job_reference` | blob contents | Parse the YAML and look for the reference in job definitions |

Malformed JSON or YAML is **not** absence. If you cannot parse a file you were
able to fetch, that repository's content-based signatures are unevaluated for
this sweep — that is `partial`, not `ok`.

---

## Step 4 — Turn matches into observations

You have this sweep's matched artifacts. `store.ts` gives you the previous
sweep's `ArtifactState[]`. `diff.ts` produces the log:

| Situation | Emit |
|---|---|
| Matched now, no prior state | `added` |
| Matched now, prior state present, blob SHA changed | `updated` |
| Matched now, prior state present, blob SHA unchanged | `unchanged` |
| Matched now, prior state was removed | `added` — `foldObservations` counts the re-add as a revision |
| Not matched now, prior state present, **scan was `ok`** | `removed` |
| Not matched now, prior state present, **scan was not `ok`** | *emit nothing* |

That last row is the rule the whole product rests on. A failed or partial scan
cannot prove a file is gone. If you emit `removed` on a scan you could not
complete, you manufacture a lapse out of a collector failure — and lapses are the
most decision-relevant thing on the Adoption Story page.

Each observation carries commit metadata:

```
GET /projects/:id/repository/commits?path=<artifact>&per_page=1&ref_name=<branch>
     → commitSha (short), commitDate (committed_date)
```

One call per **changed** artifact, not per artifact. On a steady-state sweep this
is a small number.

`observedAt` is the sweep's own date. `commitDate` is when the file was actually
last touched. Store both, always. On the first sweep everything is `added` with
an `observedAt` of today and a `commitDate` that may be years old — that gap is
what stops day one reading as an adoption spike.

---

## Step 5 — Record what you could not read

Every attempted repository gets a `ScanTarget`, including the successes.

| Outcome | When |
|---|---|
| `ok` | Tree read completely, every needed blob fetched and parsed |
| `partial` | Tree truncated, or a needed blob failed or would not parse |
| `failed` | Could not read the repository at all |
| `skipped` | Nothing to read — `empty_repo`, or no `default_branch` |

Map GitLab's errors onto `ScanFailureReason` honestly:

| Signal | Reason |
|---|---|
| 403 | `permission_denied` |
| 404 on tree with a default branch present | `no_default_branch` |
| Tree response hit the pagination cap | `tree_truncated` |
| 429 | `rate_limited` |
| Request timeout | `timeout` |
| Repository above your walk budget | `repository_too_large` |
| `empty_repo: true` | `empty_repository` |

**Do not retry until you get a success and record only the win.** Retry for
transient failures, certainly — but the outcome you persist must describe what
the sweep could actually establish. A collector that hides its own failures turns
coverage into a constant 100% and empties the unknown bucket, which is the
product's main defence against overstating adoption.

Finally write the `ScanRun`: `startedAt`, `durationSeconds`, `catalogVersion`
(from `CATALOG_VERSION`), `attempted`, `ok`, `partial`, `failed`, `skipped`, and
`status: "degraded"` with a `degradedReason` if something went wrong at the
platform level rather than per repository.

---

## Step 6 — Swap the data source

`src/lib/dataset.ts` today:

```ts
export function getDataset(): IndexedDataset {
  if (cached) return cached;
  cached = indexDataset(buildDataset());   // ← synthetic
  return cached;
}
```

After:

```ts
export async function getDataset(): Promise<IndexedDataset> {
  if (cached) return cached;
  const observations = await store.loadObservations();
  const artifactStates = foldObservations(observations);       // derive.ts, unchanged
  const summaries = computeSummaries({                          // derive.ts, unchanged
    repositories, artifactStates,
    latestScanTargets: await store.loadLatestScanTargets(),
    today: todayIso(),
  });
  cached = indexDataset({ /* …assembled Dataset… */ });
  return cached;
}
```

`getDataset` becomes async, so `loadPageView` in `src/lib/page-data.ts` awaits it —
it is already an async function, so this is a one-line change. Every page already
awaits `loadPageView`.

Cache with a TTL or invalidate when a sweep completes. Do not rebuild per request:
the fold is cheap but not free, and pages call it on every navigation.

---

## Rate limits and cost

Per weekly sweep at roughly 1,280 repositories:

| Call | Count |
|---|---|
| Trees (1 per repo, plus pagination) | ~1,300–2,000 |
| Blob reads (only where the tree showed a candidate) | ~3,000–4,000 |
| Commit lookups (only for changed artifacts) | low hundreds |
| Languages + contributors | ~2,560, or move to monthly |
| Estate enumeration | ~50 |

**Order of magnitude: 8,000–10,000 requests.** Whether that is minutes or hours
depends entirely on your instance's configured rate limit — get that number from
your GitLab administrator rather than assuming, because self-managed limits vary
widely and the default is not the same as gitlab.com's.

Practical shape: a concurrency cap in the low tens, exponential backoff on 429
that honours `Retry-After`, and a per-repository budget so one enormous monorepo
cannot consume the sweep. When you hit that budget, the outcome is
`repository_too_large` — which is a recorded fact, not a failure to hide.

---

## Token scope

A read-only token with `read_api` and `read_repository` over the groups in scope.

A token that cannot see private repositories does not produce a smaller estate —
it produces `permission_denied` on every sweep, and those become *permanent*
unknowns rather than a one-off gap. That is the correct behaviour and it will be
visible on the coverage tile, which is the point. But it means a badly-scoped
token shows up as a data-quality problem rather than a silent absence, so check
the scope before blaming the collector.
