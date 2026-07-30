# AI Enablement Observatory

> **Status:** ✅ Baseline shipped · **Created:** 2026-07-27
> Synthetic data only — no GitLab instance is connected.

An executive dashboard reporting **repository-visible AI enablement** across a
large GitLab estate: which repositories contain evidence that an AI coding tool
has been configured, which tools, how deeply, how it is changing, and how much of
the estate the scanner could actually read.

## The one thing to understand

This product measures **files in repositories**. A repository counts as enabled
when a scan found an artifact that exists to configure an AI coding tool — an
instruction file, a settings file, a set of custom commands.

That is evidence a team *set a tool up*. It is **not** evidence that anyone used
it, how often, or to what effect. A repository with a rich configuration may be
dormant; a team using a tool constantly through their own editor leaves no trace
here at all. Every figure is a floor on enablement, never a measure of individual
developer activity or productivity.

Every screen in the product says so, and the Methodology page sets out the limits
in full.

## Running it

```bash
npm install
npm run dev        # http://localhost:4350 on this concept branch
npm run verify     # typecheck + tests + production build
```

| Script | Does |
|---|---|
| `npm run dev` | Dev server on :4350 (this concept branch) |
| `npm run build` / `npm start` | Production build and serve |
| `npm test` | Vitest — data layer, filter engine, metrics, Ask view helpers |
| `npm run typecheck` | `tsc --noEmit`, strict |
| `npm run lint` | ESLint (next/core-web-vitals + next/typescript) |
| `npm run verify` | All of the above, in order |

## The four pages

| Page | Answers |
|---|---|
| **Overview** (`/`) | How far along are we, is it still moving, can I trust the number, where is it concentrated, what are teams using |
| **Adoption trends** (`/trends`) | How the rate, tool mix and artifact churn moved over twelve months; cohort durability; scan coverage over time |
| **Repositories** (`/repositories`) | Every repository in scope, with drill-down to file path, commit, scan run and the caveat attached to each signature |
| **Catalogue & method** (`/catalog`) | Every detection signature with its GitLab API provenance, and an explicit account of what this method cannot see |

On this concept branch every page also carries **Ask the estate** — a resident,
non-functional conversational surface. See [`docs/CONCEPTS.md`](docs/CONCEPTS.md)
section 5.

## Architecture

```
src/
├── app/                     four pages + loading / error / not-found
├── components/
│   ├── charts/              Recharts wrappers, each paired with an SR data table
│   ├── data/                bar lists, stacked bars, standing notices
│   ├── filters/             URL-backed filter context, facet popovers, filter bar
│   ├── repos/               repository table, evidence drawer
│   ├── shell/               sidebar and mobile nav
│   └── ui/                  primitives, controls, tooltips, stat tiles
└── lib/
    ├── types.ts             domain model; every field marked [GitLab] or [derived]
    ├── signatures.ts        the detection catalogue — 27 signatures with provenance
    ├── generate/            deterministic synthetic estate, evidence, scans
    ├── derive.ts            observation log → artifact state → repository summary
    ├── filters.ts           URL ⇄ filter state, and the scope/evidence split
    ├── metrics.ts           headline, weekly series, breakdowns, cohorts
    └── dataset.test.ts      38 tests over the data layer and filter semantics
```

**Data flow.** A seeded generator builds the estate once per process. Pages are
server components that parse `searchParams`, apply filters, compute aggregates and
render. The client ships no dataset — only the interactive filter bar and the
chart components.

**Filter state lives in the URL.** Every view is a link someone can send to a
colleague, and the back button works.

## Design rules the code is held to

1. **Every rate shows its denominator** on the same line, at the same weight.
2. **Evidence filters narrow the numerator, never the denominator.** Filtering to
   one tool answers "how much of the estate carries this", not "100%".
3. **Repositories we could not scan are never counted as "no evidence"** — they
   are reported as unknown, and coverage is a first-class number.
4. **Every caveat travels with its number**, not in a separate help page.
5. **Charts carry a screen-reader table** with the same figures.

## Docs

- [`docs/SCOPE.md`](docs/SCOPE.md) — what this is, who for, what is out of scope
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — dated log of consequential choices
- [`docs/IMPLEMENTATION-PLAN.md`](docs/IMPLEMENTATION-PLAN.md) — build plan and DoD
- [`docs/CONCEPTS.md`](docs/CONCEPTS.md) — concept branches, ports and hypotheses
- [`docs/screenshots/`](docs/screenshots) — captured from the running build

## Licence

[MIT](LICENSE). The data is synthetic; no GitLab instance is connected.
