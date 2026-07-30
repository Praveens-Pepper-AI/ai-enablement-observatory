import type { Metadata } from "next";

import { MeasurementScopeLine, Notice } from "@/components/data/notices";
import { ClearFiltersButton, IncludeStaleButton } from "@/components/filters/quick-actions";
import { EvidenceContent } from "@/components/repos/evidence-content";
import { EvidenceDrawer } from "@/components/repos/evidence-drawer";
import {
  Pagination,
  RowOpenButton,
  SelectableRow,
  SortHeader,
} from "@/components/repos/table-controls";
import {
  Card,
  Chip,
  EmptyState,
  PageHeading,
  TableScroller,
} from "@/components/ui/primitives";
import { formatDate, formatRelativeDays } from "@/lib/dates";
import { PAGE_SIZE } from "@/lib/filters";
import { loadPageView, type PageSearchParams } from "@/lib/page-data";
import { getRepositoryDetail } from "@/lib/repository-detail";
import {
  ADOPTION_STAGE_DESCRIPTION,
  ADOPTION_STAGE_LABEL,
  CONFIDENCE_LABEL,
  SCAN_FAILURE_REASON_LABEL,
  SCAN_OUTCOME_LABEL,
  TOOL_FAMILY_LABEL,
} from "@/lib/types";
import {
  CONFIDENCE_CHIP,
  FAMILY_COLOR,
  SCAN_CHIP,
  STAGE_CHIP,
  cn,
  formatInteger,
  plural,
} from "@/lib/ui";

export const metadata: Metadata = { title: "Repositories" };

export default async function RepositoriesPage({
  searchParams,
}: {
  searchParams: PageSearchParams;
}) {
  const raw = await searchParams;
  const { dataset, filters, view } = await loadPageView(searchParams);

  const selectedId = typeof raw.repo === "string" ? raw.repo : undefined;
  const detail = selectedId ? getRepositoryDetail(dataset, view, selectedId) : null;

  const total = view.repositories.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const rows = view.repositories.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow="Repository explorer"
        title="Evidence, repository by repository"
        lede={
          <>
            Every repository passing the current filters, with the artifacts found in it. Select a
            row to see the file paths, commit history and detection method behind its
            classification — including the caveats that apply to each signature.
          </>
        }
      >
        <p className="numeric text-[12.5px] text-muted">
          {formatInteger(total)} of {formatInteger(view.totalRepositoryCount)} repositories in the
          estate
        </p>
      </PageHeading>

      {view.isHistoricalView ? (
        <Notice tone="info" title={`Reconstructed as at ${formatDate(view.asOf)}`}>
          Artifact presence, stage and counts reflect that sweep. Repository metadata — last
          activity, archive state, ownership — is always current.
        </Notice>
      ) : null}

      {view.staleExcludedCount > 0 ? (
        <Notice
          tone="caution"
          title={`${formatInteger(view.staleExcludedCount)} stale ${plural(view.staleExcludedCount, "repository", "repositories")} hidden`}
          action={<IncludeStaleButton />}
        >
          Repositories with no push activity in {filters.stalenessDays}{" "}
          {plural(filters.stalenessDays, "day")} are excluded by default.
        </Notice>
      ) : null}

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            title="No repositories match these filters"
            description="Every repository in the estate fails at least one of the current conditions. Widen the window, include stale repositories, or clear a facet."
            action={<ClearFiltersButton />}
          />
        ) : (
          <>
            <TableScroller>
              <table className="w-full min-w-[1120px] border-collapse text-left">
                <caption className="sr-only">
                  Repositories with their AI enablement stage, tooling evidence and scan status
                </caption>
                <thead>
                  <tr className="border-b border-line bg-sunken text-[11px] uppercase tracking-[0.05em] text-muted">
                    <SortHeader sortKey="path" className="sticky left-0 z-10 bg-sunken">
                      Repository
                    </SortHeader>
                    <SortHeader sortKey="stage">Stage</SortHeader>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Tooling
                    </th>
                    <SortHeader sortKey="artifacts">Artifacts</SortHeader>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Confidence
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Language
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Owner
                    </th>
                    <SortHeader sortKey="firstEnabled">First seen</SortHeader>
                    <SortHeader sortKey="activity">Last activity</SortHeader>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Scan
                    </th>
                  </tr>
                </thead>
                <tbody className="text-[12.5px]">
                  {rows.map((repo) => {
                    const summary = view.summaryByRepositoryId.get(repo.id);
                    if (!summary) return null;
                    const ownership = dataset.ownershipByRepositoryId.get(repo.id);
                    const stale = summary.daysSinceActivity > filters.stalenessDays;

                    return (
                      <SelectableRow
                        key={repo.id}
                        repositoryId={repo.id}
                        selected={selectedId === repo.id}
                      >
                        <td
                          className={cn(
                            "sticky left-0 z-10 max-w-[280px] px-3 py-2",
                            selectedId === repo.id ? "bg-accent-soft" : "bg-surface",
                          )}
                        >
                          <RowOpenButton
                            repositoryId={repo.id}
                            name={repo.name}
                            path={repo.pathWithNamespace}
                            selected={selectedId === repo.id}
                          />
                        </td>

                        <td className="px-3 py-2">
                          <Chip
                            className={STAGE_CHIP[summary.stage]}
                            title={ADOPTION_STAGE_DESCRIPTION[summary.stage]}
                          >
                            {ADOPTION_STAGE_LABEL[summary.stage]}
                          </Chip>
                        </td>

                        <td className="px-3 py-2">
                          {summary.currentToolFamilies.length === 0 ? (
                            <span className="text-faint">—</span>
                          ) : (
                            <span className="flex items-center gap-1">
                              {summary.currentToolFamilies.map((family) => (
                                <span
                                  key={family}
                                  title={TOOL_FAMILY_LABEL[family]}
                                  className="size-2.5 rounded-full"
                                  style={{ background: FAMILY_COLOR[family] }}
                                />
                              ))}
                              <span className="sr-only">
                                {summary.currentToolFamilies
                                  .map((family) => TOOL_FAMILY_LABEL[family])
                                  .join(", ")}
                              </span>
                            </span>
                          )}
                        </td>

                        <td className="numeric px-3 py-2 text-ink">
                          {summary.currentArtifactCount}
                          {summary.removedArtifactCount > 0 ? (
                            <span
                              className="ml-1 text-[11px] text-critical"
                              title={`${summary.removedArtifactCount} removed`}
                            >
                              −{summary.removedArtifactCount}
                            </span>
                          ) : null}
                        </td>

                        <td className="px-3 py-2">
                          {summary.bestConfidence ? (
                            <Chip className={CONFIDENCE_CHIP[summary.bestConfidence]}>
                              {CONFIDENCE_LABEL[summary.bestConfidence]}
                            </Chip>
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-muted">
                          {repo.primaryLanguage ?? <span className="text-faint">Unknown</span>}
                        </td>

                        <td className="max-w-[130px] px-3 py-2">
                          {ownership?.teamName ? (
                            <span className="block truncate text-muted" title={ownership.teamName}>
                              {ownership.teamName}
                            </span>
                          ) : (
                            <span className="text-faint" title="No CODEOWNERS entry and no group owner">
                              Unknown
                            </span>
                          )}
                        </td>

                        <td className="numeric px-3 py-2 text-muted">
                          {summary.firstEnabledAt ? (
                            formatDate(summary.firstEnabledAt)
                          ) : (
                            <span className="text-faint">—</span>
                          )}
                        </td>

                        <td className="numeric px-3 py-2">
                          <span className={stale ? "text-caution" : "text-muted"}>
                            {formatRelativeDays(summary.daysSinceActivity)}
                          </span>
                          {repo.archived ? (
                            <span className="ml-1 text-[11px] text-faint">archived</span>
                          ) : null}
                        </td>

                        <td className="px-3 py-2">
                          <Chip
                            className={SCAN_CHIP[summary.latestScanOutcome]}
                            title={
                              summary.latestScanFailureReason
                                ? SCAN_FAILURE_REASON_LABEL[summary.latestScanFailureReason]
                                : undefined
                            }
                          >
                            {SCAN_OUTCOME_LABEL[summary.latestScanOutcome]}
                          </Chip>
                        </td>
                      </SelectableRow>
                    );
                  })}
                </tbody>
              </table>
            </TableScroller>

            <Pagination page={page} pageCount={pageCount} total={total} pageSize={PAGE_SIZE} />
          </>
        )}
      </Card>

      <MeasurementScopeLine />

      {detail ? (
        <EvidenceDrawer
          repositoryId={detail.repository.id}
          title={detail.repository.name}
          subtitle={detail.repository.pathWithNamespace}
        >
          <EvidenceContent detail={detail} />
        </EvidenceDrawer>
      ) : null}
    </div>
  );
}
