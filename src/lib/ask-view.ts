import {
  PARAM_KEYS,
  parseFilters,
  serializeFilters,
  type SearchParamsInput,
} from "./filters";

/**
 * Describing the current view to the Ask surface.
 *
 * The count of active filters has to agree with the filter bar's own idea of
 * "is anything set", or the panel would claim a view is filtered when the Reset
 * affordance says it is not. So this does not re-implement the rule: it runs the
 * URL through the canonical `parseFilters` → `serializeFilters` round trip and
 * counts what survives, exactly as `hasActiveFilters` does.
 *
 * That round trip is what makes the count honest rather than a substring tally:
 *
 *  - an invalid value (`fam=nonsense`) is dropped by `restrict` during parsing
 *    and never reaches the serialiser, so it does not count;
 *  - an explicitly-written default (`arch=active`) parses to the default and is
 *    omitted on the way out, so it does not count either;
 *  - params that are not filters at all — `page`, `sort`, `dir`, and the
 *    evidence drawer's `repo` — are excluded, because none of them narrows the
 *    population.
 */

/** `URLSearchParams` → the shape `parseFilters` expects, preserving repeats. */
export function toSearchParamsInput(params: URLSearchParams): SearchParamsInput {
  const input: SearchParamsInput = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    input[key] = values.length > 1 ? values : values[0];
  }
  return input;
}

/** How many filters are genuinely narrowing the current view. */
export function countActiveFilters(params: URLSearchParams): number {
  const active = serializeFilters(parseFilters(toSearchParamsInput(params)));
  // Ordering and pagination describe how the view is presented, not which
  // repositories are in it. The filter bar's Reset ignores them for the same
  // reason.
  active.delete(PARAM_KEYS.page);
  active.delete(PARAM_KEYS.sort);
  active.delete(PARAM_KEYS.direction);
  return [...active.keys()].length;
}

/** Plain-language summary of the count, for the context card. */
export function describeActiveFilters(count: number): string {
  if (count === 0) return "default view";
  return `${count} ${count === 1 ? "filter" : "filters"} active`;
}
