import { getDataset, type IndexedDataset } from "./dataset";
import { applyFilters, parseFilters, type FilteredView, type FilterState } from "./filters";
import type { SearchParamsInput } from "./filters";

/** Next 15 hands page components a promise of the search params. */
export type PageSearchParams = Promise<SearchParamsInput>;

export interface PageView {
  dataset: IndexedDataset;
  filters: FilterState;
  view: FilteredView;
}

/** Every page resolves its data the same way, so every page agrees. */
export async function loadPageView(searchParams: PageSearchParams): Promise<PageView> {
  const dataset = getDataset();
  const filters = parseFilters(await searchParams);
  const view = applyFilters(dataset, filters);
  return { dataset, filters, view };
}
