# CLAUDE.md — AI Enablement Observatory

Orientation for any AI agent working in this repository.

## What this project is

An **executive dashboard for repository-visible AI enablement** across a large
GitLab estate, running on deterministic synthetic data. Next.js 15 App Router,
TypeScript strict, Tailwind v4, Radix, Recharts, Vitest.

Full scope in [`docs/SCOPE.md`](docs/SCOPE.md); architecture and commands in
[`README.md`](README.md); every consequential choice in
[`docs/DECISIONS.md`](docs/DECISIONS.md).

## The product rule that governs every change

This product measures **files in repositories** — evidence a team *configured* an
AI coding tool. It is never evidence that anyone *used* one, and never evidence
about productivity.

Before you add or change any number, label or chart, check it against these five:

1. **Every rate shows its denominator** on the same line, at the same weight.
2. **Evidence filters narrow the numerator, never the denominator.** Filtering to
   one tool family must answer "how much of the estate carries this", not "100%".
   `applyFilters` returns `scopeRepositories` (population) and `repositories`
   (matched) for exactly this reason — do not collapse them.
3. **Repositories that failed to scan are reported as unknown**, never folded
   into "no evidence". Coverage is a first-class figure.
4. **Every caveat travels with its number.** Signature limitations live in the
   evidence drawer and the catalogue, not in a help page nobody opens.
5. **No per-developer measurement, ever.** The data model has nowhere to put it,
   by design. If a request implies it, say so rather than approximating it.

If you find yourself writing "productivity", "usage", or "developers used" about
a figure on screen, the wording is wrong.

## Where things live

```
src/lib/          data layer — types, signature catalogue, generator, derivation,
                  filters, metrics. This is where the product's honesty lives.
src/app/          four pages: / (Overview), /trends, /repositories, /catalog
src/components/   charts, filters, repository table + evidence drawer, ui kit
docs/             SCOPE, DECISIONS, IMPLEMENTATION-PLAN, CONCEPTS, screenshots
```

`src/lib/derive.ts` is deliberately independent of the generator: when a real
GitLab connector replaces the synthetic data, that file is the part that stays.

## Commands

```bash
npm run dev       # :4310
npm run verify    # typecheck + vitest + production build — run before parking work
npm test          # data layer, filter semantics, metrics
```

## Branches

`main` is the Executive Pulse baseline. Each concept explores one distinct
executive hypothesis on its own branch, built from the same deterministic data
contract so the numbers stay directly comparable. See
[`docs/CONCEPTS.md`](docs/CONCEPTS.md). Never overwrite a parked baseline.

## Conventions

- **Formatting:** governed by `.editorconfig`.
- **Decisions:** any consequential choice goes in `docs/DECISIONS.md` as a short
  dated entry — decision, why, alternatives considered.
- **Verification:** `npm run verify` green, then a browser pass. Screenshots in
  `docs/screenshots/` are captured from the running production build, not dev.
- **Working style:** finish the whole thing, tests and docs included. Search
  before building; verify before shipping.

## How to start a work session here

1. Read this file, then `README.md` and `docs/DECISIONS.md`.
2. `npm run verify` to confirm the baseline is green before changing anything.
3. Check `docs/CONCEPTS.md` for which branch you should be on.
4. Keep the docs current in the same session as the code.
