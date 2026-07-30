# Verification

How to prove the connector works, and what a wrong answer looks like when it is
wearing a right answer's clothes.

A connector that returns plausible numbers is not evidence of anything. Every
check below has a specific failure it is designed to catch.

---

## Before you touch the collector

The application's own gate must be green on the build you started from:

```bash
npm run verify      # typecheck + tests + production build
npx eslint .
```

The parked build carries **73 tests**. If that number has fallen, something was
deleted rather than replaced.

---

## Unit tests you must write

`match.ts` is pure and cheap to test. It is also where the subtle bugs live.

| Test | Catches |
|---|---|
| `path_exact` matches only the full path | `CLAUDE.md` matching `docs/CLAUDE.md` |
| `**/AGENTS.md` matches nested but not the root file | double-counting against `sig.codex.agents_md` |
| `file_key` parses before matching | a key inside a comment or unrelated string counting as evidence |
| Malformed JSON returns *unevaluated*, not *absent* | a broken settings file reading as "no AI configured" |
| `dependency_name` looks only in declared dependency sections | a package named in a README counting |
| Each glob returns the concrete path that matched | the drawer showing a pattern instead of a file |

The malformed-file test is the important one. The natural implementation returns
"no match" for a file it could not parse, which silently converts a parse failure
into a claim about the repository.

---

## Diff-engine tests

| Scenario | Expected |
|---|---|
| Artifact present, prior state absent | one `added` |
| Present, blob SHA unchanged | `unchanged` |
| Present, blob SHA changed | `updated` |
| Absent, prior present, scan `ok` | one `removed` |
| **Absent, prior present, scan `partial`** | **nothing emitted** |
| **Absent, prior present, scan `failed`** | **nothing emitted** |
| Present, prior state was removed | `added`, and the fold counts a revision |

The two bold rows are the contract. Assert them explicitly — they are the
difference between an honest dashboard and one that manufactures lapses out of
its own failures.

---

## After the first real sweep

### Shape checks

| Check | Expected | A failure means |
|---|---|---|
| Coverage | above 90%, **below 100%** | 100% almost certainly means failures are being retried away or not recorded |
| Ownership unresolved | 10–35% | far below suggests a group owner is answering for everything |
| Repositories with evidence | plausible against a hand count of a group you know | matcher too loose or too strict |
| Distinct failure reasons | more than one | a single reason for everything suggests one error path swallowing the rest |

Coverage of exactly 100% is the single most suspicious number your collector can
produce. Some repositories genuinely cannot be read — a token without access
fails every sweep, and that is a fact worth showing.

### Spot-check by hand

Pick three repositories you know: one with a rich AI setup, one with nothing, one
archived. Open each in GitLab, list what is actually there, and compare against
the evidence drawer at `/repositories?repo=<id>`.

Check the drawer shows the **concrete path** for glob signatures — a real file,
not a pattern — and that `observedAt` and `commitDate` differ where the file
predates your first sweep.

### The first-sweep artefact

On sweep one every artifact is `added`. That is correct and unavoidable.

What must also be true: `commitDate` on those rows spreads back across months or
years. If every `commitDate` equals `observedAt`, you are not fetching commit
metadata, and every cohort and transition figure downstream is built on a
fabricated start date.

---

## After the second sweep

This is the first sweep that can prove the diff engine works at all.

| Check | Expected |
|---|---|
| Total observations | far fewer than sweep one — steady state is small |
| `unchanged` rows | the bulk of matched artifacts |
| `added` / `removed` | only where something genuinely moved |
| A repository that failed sweep two | keeps its stage from sweep one, emits no `removed` |

That last row is worth constructing deliberately: revoke access to one repository
before the sweep, then confirm it carries its stage forward, appears as unknown
rather than lapsed, and shows in the coverage figure.

---

## Browser verification

The application's own honesty rules must still hold on real data.

| Check | Where | Expected |
|---|---|---|
| Denominator visible | every tile | rate and its population on the same line |
| Denominator **fixed** under a facet | `/?fam=cursor` | matched count falls, `of N repositories in scope` does **not** |
| Unknown reported | Overview coverage tile | non-zero, matching your `scanTargets` |
| Point-in-time | `/?to=<earlier sweep>` | rate agrees between tile and chart |
| Page overflow | 1800px and 390px | `document.scrollWidth - clientWidth === 0` |
| Console | every route, both widths | no messages |

The fixed-denominator check is the one to run first. If filtering to one tool
family makes the rate read 100%, `scopeRepositories` and `repositories` have been
collapsed somewhere, and every filtered view in the product is now lying.

---

## Load the dashboard's own agent surface

This build carries **Ask the estate** — a resident panel on every route. It is
deliberately non-functional: it renders the reader's question and an explicit
"not connected" notice, and never fabricates an answer.

If you connect a model to it, that boundary becomes yours to hold. The rules do
not change: it may answer only from scan evidence, it must show the repositories
and signatures it drew on, and it must decline anything about individual
developers rather than approximating it. See `src/components/ask/ask-suggestions.ts`
for the remit as the product states it to the reader.

---

## What to report

State what you ran and what it returned, not that it passed.

- exact commands and their output
- coverage, unknown count, ownership-unresolved share
- the three hand-checked repositories, with what GitLab shows against what the drawer shows
- sweep-two observation counts by change type
- anything you could not verify, named as such

An unverified claim reported as verified is worse than a gap, because the gap can
be closed by whoever reads the report and the false claim cannot.
