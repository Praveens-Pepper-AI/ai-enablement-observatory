import type { Metadata } from "next";

import {
  AdoptionTrendChart,
  ChurnChart,
  CoverageChart,
  FamilyTrendChart,
} from "@/components/charts/charts";
import { BarList, StackedBar, type BarListItem } from "@/components/data/bar-list";
import { MeasurementScopeLine, Notice } from "@/components/data/notices";
import { ClearFiltersButton } from "@/components/filters/quick-actions";
import {
  Card,
  CardHeader,
  Caveat,
  Chip,
  EmptyState,
  PageHeading,
  TableScroller,
  TrendArrow,
} from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { formatDate } from "@/lib/dates";
import { loadPageView, type PageSearchParams } from "@/lib/page-data";
import {
  computeAdoptionSeries,
  computeCohorts,
  computeGroupBreakdown,
  computeHeadline,
  computeScanHealth,
} from "@/lib/metrics";
import {
  ADOPTION_STAGES,
  ADOPTION_STAGE_LABEL,
  SCAN_FAILURE_REASON_LABEL,
  TOOL_FAMILIES,
  TOOL_FAMILY_LABEL,
} from "@/lib/types";
import {
  STAGE_COLOR,
  formatDelta,
  formatDuration,
  formatInteger,
  formatPercent,
  plural,
} from "@/lib/ui";

export const metadata: Metadata = { title: "Adoption trends" };

export default async function TrendsPage({ searchParams }: { searchParams: PageSearchParams }) {
  const { dataset, view } = await loadPageView(searchParams);
  const series = computeAdoptionSeries(dataset, view);
  const headline = computeHeadline(dataset, view);
  const scan = computeScanHealth(dataset);
  const cohorts = computeCohorts(view);
  // Ranking by rate alone lets a group with 7 of 11 repositories outrank one with
  // 33 of 58. For a breadth question that is noise, so small groups are excluded
  // and the threshold is stated on the card.
  const MIN_GROUP_SIZE = 10;
  const groups = computeGroupBreakdown(dataset, view, 1).filter(
    (group) => group.total >= MIN_GROUP_SIZE,
  );

  const first = series[0];
  const last = series.at(-1);
  const rateDelta = (last?.rate ?? 0) - (first?.rate ?? 0);
  const velocityDelta = headline.velocityPerWeek - headline.priorVelocityPerWeek;

  const totals = series.reduce(
    (acc, point) => ({
      added: acc.added + point.artifactsAdded,
      removed: acc.removed + point.artifactsRemoved,
      updated: acc.updated + point.artifactsUpdated,
    }),
    { added: 0, removed: 0, updated: 0 },
  );

  const activeFamilies = TOOL_FAMILIES.filter((family) =>
    series.some((point) => (point.byFamily[family] ?? 0) > 0),
  );

  const degradedRuns = dataset.scanRuns
    .filter((run) => run.status === "degraded" && run.degradedReason !== null)
    .map((run) => ({ date: run.startedAt, reason: run.degradedReason as string }));

  if (view.scopeRepositories.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeading eyebrow="Adoption trends" title="How enablement has moved" />
        <Card>
          <EmptyState
            title="Nothing to plot"
            description="No repository matches the current filters, so there is no series to draw."
            action={<ClearFiltersButton />}
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow="Adoption trends"
        title="How enablement has moved"
        lede={
          <>
            Weekly sweeps from {formatDate(view.windowStart)} to {formatDate(view.asOf)}, over{" "}
            {formatInteger(headline.inScope)} repositories in the current scope. Rates are
            recomputed against the repositories that existed in each week, so a growing estate does
            not flatter the trend.
          </>
        }
      />

      <section aria-label="Movement over the window" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          emphasis
          label="Rate change"
          value={
            <>
              {formatPercent(first?.rate ?? 0, 0)} → {formatPercent(last?.rate ?? 0, 0)}
            </>
          }
          denominator={`${formatInteger(first?.enabled ?? 0)} → ${formatInteger(last?.enabled ?? 0)} repositories with evidence`}
          hint="Enablement rate at the start and end of the selected window, each against the repositories in scope at that time."
          trend={
            <>
              <TrendArrow delta={rateDelta} /> {formatDelta(rateDelta * 100, 1)} percentage points
            </>
          }
        />

        <StatTile
          label="Weekly velocity"
          value={headline.velocityPerWeek.toFixed(1)}
          denominator="repositories newly enabled per week, last 8 weeks"
          hint="Mean over the final eight sweeps of the window, compared with the eight before it. Velocity, not total, is what tells you whether a rollout is still moving."
          trend={
            <>
              <TrendArrow delta={velocityDelta} /> against{" "}
              {headline.priorVelocityPerWeek.toFixed(1)} in the prior eight weeks
            </>
          }
        />

        <StatTile
          label="Artifact churn"
          value={formatInteger(totals.added)}
          denominator={`added · ${formatInteger(totals.updated)} revised · ${formatInteger(totals.removed)} removed`}
          hint="Counts artifacts, not repositories. Revisions matter: a file added once and never touched again is a weaker signal than one a team keeps editing."
          trend={
            totals.added === 0
              ? "No additions in this window"
              : `${formatPercent(totals.removed / totals.added, 0)} of additions were later removed`
          }
        />

        <StatTile
          label="Lapsed in window"
          value={formatInteger(headline.lapsedInWindow)}
          denominator={`${plural(headline.lapsedInWindow, "repository", "repositories")} that dropped to zero artifacts`}
          hint="Repositories where every artifact was removed during the window. The clearest evidence that a tool was tried and abandoned."
          trend={`${formatInteger(headline.lapsed)} lapsed in total across the estate in scope`}
        />
      </section>

      <Card>
        <CardHeader
          title="Enablement rate over time"
          description="Share of in-scope repositories carrying at least one AI-tool artifact, by weekly sweep."
        />
        <div className="px-3 pb-4 pt-4">
          <AdoptionTrendChart points={series} height={300} />
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            title="Tool mix over time"
            description="Repositories carrying at least one artifact from each family. Bands overlap: a repository running two tools is counted in both."
          />
          <div className="px-3 pb-4 pt-4">
            <FamilyTrendChart points={series} families={activeFamilies} />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-5 py-3">
            {activeFamilies.map((family) => (
              <span key={family} className="flex items-center gap-1.5 text-[11.5px] text-muted">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: `var(--tool-${TOOL_FAMILIES.indexOf(family) + 1})` }}
                />
                {TOOL_FAMILY_LABEL[family]}
                <span className="numeric text-faint">
                  {last?.byFamily[family] ?? 0}
                </span>
              </span>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Artifact churn"
            description="Additions and revisions above the axis, removals below. Removal weeks are where the interesting conversations start."
          />
          <div className="px-3 pb-4 pt-4">
            <ChurnChart points={series} height={244} />
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Cohort durability"
            description="Repositories grouped by the quarter their first artifact was observed, showing where each cohort stands today."
          />
          {cohorts.length === 0 ? (
            <EmptyState
              title="No cohorts yet"
              description="No repository in scope has ever shown an artifact, so there is nothing to follow through time."
            />
          ) : (
            <div className="divide-y divide-line">
              {cohorts.map((cohort) => (
                <div key={cohort.key} className="px-5 py-3">
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="text-[12.5px] font-medium text-ink">{cohort.key}</span>
                    <span className="numeric text-[12px] text-muted">
                      {formatInteger(cohort.size)}{" "}
                      {plural(cohort.size, "repository", "repositories")}
                      {cohort.lapseRate > 0 ? (
                        <span className="ml-2 text-critical">
                          {formatPercent(cohort.lapseRate, 0)} lapsed
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <StackedBar
                    total={cohort.size}
                    segments={ADOPTION_STAGES.filter((stage) => stage !== "none").map((stage) => ({
                      key: stage,
                      label: ADOPTION_STAGE_LABEL[stage],
                      value: cohort.byStage[stage],
                      color: STAGE_COLOR[stage],
                    }))}
                  />
                </div>
              ))}
            </div>
          )}
          <Caveat className="border-t border-line px-5 py-3">
            Cohorts are assigned by first observation, so repositories already configured before
            the first sweep all land in the earliest bucket. Their true start date is earlier than
            shown.
          </Caveat>
        </Card>

        <Card>
          <CardHeader
            title="Breadth across groups"
            description={`Enablement rate by second-level GitLab group — the number that shows whether adoption is broad or concentrated in a few teams. Groups with fewer than ${MIN_GROUP_SIZE} repositories in scope are omitted, because a small denominator makes any rate look decisive.`}
          />
          <div className="max-h-[420px] overflow-y-auto">
            <BarList
              mode="rate"
              items={groups.slice(0, 18).map<BarListItem>((group) => ({
                key: group.id,
                label: group.label,
                sublabel: group.parentLabel ?? undefined,
                value: group.enabled,
                total: group.total,
                color: "var(--accent)",
              }))}
              emptyMessage="No groups in scope."
            />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Scan coverage over time"
          description="Share of attempted repositories the sweep could read. Estate-wide — coverage does not respond to the filters above, because a gap in the data is a property of the collector, not of the slice you are looking at."
        />
        <div className="px-3 pb-4 pt-4">
          <CoverageChart series={scan.coverageSeries} degraded={degradedRuns} />
        </div>
        <div className="grid gap-x-8 border-t border-line md:grid-cols-2">
          <div className="px-5 py-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
              Why repositories were missed on the latest sweep
            </p>
            <ul className="space-y-1.5">
              {scan.failureReasons.map((entry) => (
                <li
                  key={entry.reason}
                  className="flex items-baseline justify-between gap-3 text-[12px]"
                >
                  <span className="min-w-0 text-muted">
                    {SCAN_FAILURE_REASON_LABEL[entry.reason]}
                  </span>
                  <span className="numeric shrink-0 font-medium text-ink">
                    {formatInteger(entry.count)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {degradedRuns.length > 0 ? (
          <div className="border-t border-line px-5 py-3 md:border-l md:border-t-0">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
              Degraded sweeps
            </p>
            <ul className="space-y-1.5">
              {degradedRuns.map((run) => (
                <li key={run.date} className="flex gap-2.5 text-[12px]">
                  <span className="numeric shrink-0 text-muted">{formatDate(run.date)}</span>
                  <span className="text-muted">{run.reason}</span>
                </li>
              ))}
            </ul>
          </div>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Recent sweeps"
          description="The last twelve runs, with what each one managed to read."
        />
        <TableScroller>
          <table className="w-full min-w-[720px] border-collapse text-left text-[12.5px]">
            <caption className="sr-only">Recent scan runs and their outcomes</caption>
            <thead>
              <tr className="border-b border-line bg-sunken text-[11px] uppercase tracking-[0.05em] text-muted">
                <th scope="col" className="px-5 py-2 font-medium">Started</th>
                <th scope="col" className="px-3 py-2 font-medium">Catalogue</th>
                <th scope="col" className="px-3 py-2 font-medium">Attempted</th>
                <th scope="col" className="px-3 py-2 font-medium">Read</th>
                <th scope="col" className="px-3 py-2 font-medium">Partial</th>
                <th scope="col" className="px-3 py-2 font-medium">Failed</th>
                <th scope="col" className="px-3 py-2 font-medium">Duration</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {[...dataset.scanRuns]
                .slice(-12)
                .reverse()
                .map((run) => (
                  <tr key={run.id} className="border-b border-line last:border-b-0">
                    <td className="numeric px-5 py-2 text-ink">{formatDate(run.startedAt)}</td>
                    <td className="numeric px-3 py-2 text-muted">v{run.catalogVersion}</td>
                    <td className="numeric px-3 py-2 text-muted">{formatInteger(run.attempted)}</td>
                    <td className="numeric px-3 py-2 text-muted">{formatInteger(run.ok)}</td>
                    <td className="numeric px-3 py-2 text-muted">{formatInteger(run.partial)}</td>
                    <td className="numeric px-3 py-2 text-muted">{formatInteger(run.failed)}</td>
                    <td className="numeric px-3 py-2 text-muted">
                      {formatDuration(run.durationSeconds)}
                    </td>
                    <td className="px-3 py-2">
                      <Chip
                        className={
                          run.status === "degraded"
                            ? "border-caution/40 bg-caution-soft text-ink"
                            : "border-positive/40 bg-positive-soft text-ink"
                        }
                        title={run.degradedReason ?? undefined}
                      >
                        {run.status === "degraded" ? "Degraded" : "Complete"}
                      </Chip>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </TableScroller>
      </Card>

      {view.isHistoricalView ? (
        <Notice tone="info" title={`Window ends ${formatDate(view.asOf)}`}>
          Series are clipped to the selected window and artifact state is reconstructed as at its
          end. Scan-coverage figures remain estate-wide and current.
        </Notice>
      ) : null}

      <MeasurementScopeLine />
    </div>
  );
}
