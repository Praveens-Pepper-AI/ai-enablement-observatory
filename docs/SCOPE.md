# Scope — AI Enablement Observatory

> **Status:** ✅ Defined 2026-07-27. Baseline shipped.
> Supersedes the empty template this file started as.

## 1. What is it? (one sentence)

An executive dashboard that reports **repository-visible AI enablement** across a
large GitLab estate — which repositories contain evidence that an AI coding tool
has been configured, which tools, how deeply, how that is changing, and how much
of the estate we actually managed to scan.

## 2. Who is it for?

A technology executive (CTO, CIO, Head of Engineering Platform) who has been
asked "how far has AI coding adoption actually got?" and needs an answer they can
defend in front of a board, an auditor, or a sceptical engineering lead.

The secondary audience is the platform team who has to stand behind the number.
They need the drill-down: which file, which commit, which scan, which caveat.

## 3. The problem

Every large organisation buying AI coding tools is asked to report on adoption,
and the available answers are all bad:

- **Vendor seat counts** measure licences bought, not tools used, and cannot be
  broken down by team or codebase.
- **Self-reported surveys** measure enthusiasm and memory.
- **Anything derived from commit volume or line counts** is both statistically
  weak and corrosive to trust the moment developers realise they are being
  measured that way.

There is one signal that is honest, cheap and already sitting in the SCM: teams
that configure an AI tool for a codebase leave files behind. `CLAUDE.md`,
`AGENTS.md`, `.cursor/rules/`, `.github/copilot-instructions.md`, `.mcp.json`.
That is a real, checkable, non-invasive floor on adoption.

## 4. What "done" looks like (success criteria)

- [x] Reports enablement level, progression, velocity, tool mix, breadth across
      the group hierarchy, and scan coverage
- [x] Every rate displays its denominator on the same line
- [x] Evidence filters narrow the numerator, never the denominator
- [x] Repositories that could not be scanned are reported as unknown, never as
      "no evidence"
- [x] Every classification drills down to file path, commit, scan run, detection
      method, and the stated limitation of that signature
- [x] Filters are URL-persisted, so any view is a shareable link
- [x] Stale repositories excluded by default with a visible, editable threshold
- [x] No claim anywhere about individual developer usage or productivity
- [x] Keyboard navigable; charts carry screen-reader data tables
- [x] Deterministic synthetic data — identical numbers on every build

## 5. Explicitly out of scope

- **Any per-developer measurement.** The data model has no place to put it, on
  purpose. This is a product decision, not an oversight.
- **Productivity or delivery-outcome claims.** No correlation of enablement with
  cycle time, defect rate, or throughput. That analysis needs controls this data
  cannot provide.
- **Vendor telemetry ingestion** (seat counts, session counts, token spend).
  A possible future integration, not this product. It answers a different
  question and carries different privacy obligations.
- **Prompt or completion content.** Never read, never stored.
- **Writing to GitLab.** Read-only, always.

## 6. Data / inputs

**Today:** a deterministic synthetic generator (`src/lib/generate/`), seeded so
every build produces identical figures. 1,279 repositories, 8 top-level groups,
52 weekly scan runs, ~3,200 artifact observations.

**In production:** GitLab REST API v4, read-only group token:

| Endpoint | Supplies |
|---|---|
| `GET /groups` | group and subgroup hierarchy |
| `GET /projects` | archived, visibility, `last_activity_at`, `default_branch`, `empty_repo` |
| `GET /projects/:id/repository/tree?recursive=true` | every path-based signature |
| `GET /projects/:id/repository/files/:path/raw` | content-based signatures |
| `GET /projects/:id/repository/commits?path=` | true commit date per artifact |
| `GET /projects/:id/languages` | language mix |
| `GET /projects/:id/members/all`, `CODEOWNERS` | ownership |

Every field in `src/lib/types.ts` is annotated `[GitLab]` or `[derived]`.

## 7. Stack & shape

Next.js 15 (App Router) · TypeScript strict · Tailwind v4 · Radix primitives ·
Recharts · Vitest. Server components compute aggregates; filter state lives in
the URL. See [DECISIONS.md](DECISIONS.md).

## 8. Open questions

- Should vendor seat data be joined in later, and if so how do we stop it
  quietly becoming a per-person metric?
- Is `AGENTS.md` still safe to attribute to Codex as more tools adopt it, or does
  it need its own vendor-neutral family alongside `Unattributed`?
- What is the right retention for per-repository scan detail? Currently 8 runs.
