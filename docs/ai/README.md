# docs/ai — orientation for an agent building the GitLab connector

You are here to replace synthetic data with a real GitLab estate, without
changing what the product means.

Read this file, then `gitlab-connector.md`. Do not start writing a collector
before you have read `data-contract.md` — the table you are filling has rules,
and most of them exist because breaking them produces a number that is wrong in
a flattering direction.

## The one thing to understand first

**Today this application has no data store.** `src/lib/dataset.ts` calls
`buildDataset()`, which is a pure function of a seed, and caches the result in a
module-level variable for the life of the process. Nothing is written to disk.
Nothing is queried.

That is the single largest change you are making. You are not "swapping an API
in" — you are introducing persistence to an application that has never had any,
and the observation log you build is the thing that makes history possible.

## What changes, and what must not

```
src/lib/
├── generate/        ← DELETE. This is the synthetic estate.
├── connect/         ← YOU BUILD THIS. GitLab client, matcher, sweep, store.
├── dataset.ts       ← EDIT. getDataset() loads from the store, not the generator.
│
├── types.ts         ← UNCHANGED. The domain model is already the contract.
├── signatures.ts    ← UNCHANGED. 27 signatures, each carrying its endpoint.
├── derive.ts        ← UNCHANGED. This is the part that was always meant to stay.
├── filters.ts       ← UNCHANGED.
├── metrics.ts       ← UNCHANGED.
├── story.ts         ← UNCHANGED.
└── ask-view.ts      ← UNCHANGED.
```

If you find yourself editing `derive.ts`, `metrics.ts` or `story.ts`, stop. Those
files take an observation log and produce every figure on screen. They do not
know or care where the log came from, and that independence is deliberate —
`derive.ts` carries a comment saying so. A connector that needs them changed is a
connector that is producing the wrong shape.

## The files here

| File | Read it when |
|---|---|
| `gitlab-connector.md` | Building the collector. The main how-to. |
| `data-contract.md` | Filling any table. What each field means and where it comes from. |
| `signature-endpoint-map.md` | Implementing detection. All 27 signatures with their endpoints. |
| `verification.md` | Before claiming it works. How to prove it, and what a wrong answer looks like. |

## The rules you cannot break

These are not style preferences. Each one exists because the product would
otherwise state something it cannot support, and three of them were defects
found in review rather than principles imagined up front.

1. **Every rate shows its denominator.** Nothing you write should make a
   numerator available without the population it divides.
2. **Evidence filters narrow the numerator, never the denominator.** `applyFilters`
   returns `scopeRepositories` and `repositories` for exactly this reason.
3. **A repository you could not read is `unknown`, never "no evidence".** This is
   the rule your collector is most likely to break, and it breaks silently — see
   `data-contract.md` § Scan outcomes.
4. **`observedAt` is not `commitDate`.** Both are stored. Collapsing them makes
   your first sweep look like a mass-adoption event.
5. **No per-developer measurement, ever.** The model has nowhere to put it. If a
   requirement implies it, say so rather than approximating it.

## Ground truth

The parked build this documentation describes:

- branch `stable/ask-the-estate-v1`, tag `ask-the-estate-v1`
- signature catalogue `2026.07.3`, 27 signatures, 2 of them excluded from the
  enablement rate by design
- `SCAN_TARGET_RETENTION_RUNS = 8` in `src/lib/types.ts` — this constant governs
  how far back per-repository readability can be proved, and the Adoption Story
  page's default comparison window is derived from it

Read the constants from the code. Do not copy numbers out of this document into
your implementation.
