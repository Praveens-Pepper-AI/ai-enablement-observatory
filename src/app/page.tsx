import type { Metadata } from "next";
import Link from "next/link";

import { AdoptionTrendChart } from "@/components/charts/charts";
import { StackedBar } from "@/components/data/bar-list";
import { MeasurementScopeLine, Notice } from "@/components/data/notices";
import { IncludeStaleButton } from "@/components/filters/quick-actions";
import {
  Card,
  CardHeader,
  EmptyState,
  MeterBar,
  PageHeading,
  TrendArrow,
} from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { InfoHint, Tooltip } from "@/components/ui/tooltip";
import { formatDate } from "@/lib/dates";
import { loadPageView, type PageSearchParams } from "@/lib/page-data";
import {
  computeAdoptionSeries,
  computeEvidenceMix,
  computeHeadline,
  computeOrganizationBreakdown,
  computeScanHealth,
} from "@/lib/metrics";
import {
  ADOPTION_STAGES,
  ADOPTION_STAGE_LABEL,
  TOOL_FAMILY_LABEL,
  TOOL_FAMILY_NOTE,
} from "@/lib/types";
import {
  FAMILY_COLOR,
  STAGE_COLOR,
  formatDelta,
  formatInteger,
  formatPercent,
  plural,
} from "@/lib/ui";

export const metadata: Metadata = { title: "Overview" };

/**
 * The executive overview.
 *
 * Design rule this page is held to: every visible block answers one distinct
 * question a leader would actually ask, and nothing else earns space here.
 *
 *   1. How far along are we?      → the rate tile and the trend chart
 *   2. Is it still moving?        → the velocity tile
 *   3. Can I trust the number?    → the coverage tile
 *   4. Where is it concentrated?  → the organisation card, movement included
 *   5. What are teams using?      → the tool-mix card
 *
 * Everything else — scan failure reasons, cohort durability, per-signature
 * counts, the full measurement caveat — lives on Trends, Repositories or
 * Methodology. Detail was not deleted; it was moved somewhere a reader has
 * already chosen to go.
 */
export default async function OverviewPage({
  searchParams,
}: {
  searchParams: PageSearchParams;
}) {
  const { dataset, filters, view } = await loadPageView(searchParams);
  const headline = computeHeadline(dataset, view);
  const series = computeAdoptionSeries(dataset, view);
  const mix = computeEvidenceMix(view);
  const orgs = computeOrganizationBreakdown(dataset, view, { withMovement: true });
  const scan = computeScanHealth(dataset);

  const velocityDelta = headline.velocityPerWeek - headline.priorVelocityPerWeek;
  const windowWeeks = series.length;

  // "Slowing" is a statement about the pace of new enablements. It is not a
  // statement about the enablement level, which is tracked separately so the
  // tile can say both things without either being mistaken for the other.
  const enabledDelta = (series.at(-1)?.enabled ?? 0) - (series[0]?.enabled ?? 0);
  const paceWord =
    velocityDelta > 0.05 ? "Accelerating" : velocityDelta < -0.05 ? "Slowing" : "Steady";
  const paceDetail =
    velocityDelta > 0.05
      ? `${velocityDelta.toFixed(1)} more per week than the previous eight`
      : velocityDelta < -0.05
        ? `${Math.abs(velocityDelta).toFixed(1)} fewer per week than the previous eight`
        : "level with the previous eight weeks";

  const topFamilies = mix.families.filter((entry) => entry.repositories > 0).slice(0, 5);
  const otherFamilies = mix.families
    .filter((entry) => entry.repositories > 0)
    .slice(5)
    .reduce((sum, entry) => sum + entry.repositories, 0);

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Executive overview"
        title="Repository-visible AI enablement"
        lede={`Across ${formatInteger(dataset.repositories.length)} GitLab repositories, as of the sweep on ${formatDate(view.asOf)}.`}
      />

      {view.isHistoricalView ? (
        <Notice tone="info" title={`Reconstructed as at ${formatDate(view.asOf)}`}>
          Artifact state has been rebuilt from the observation log up to that sweep.
        </Notice>
      ) : null}

      {view.scopeRepositories.length === 0 ? (
        <Card>
          <EmptyState
            title="No repositories match these filters"
            description="Nothing in the estate satisfies every condition at once. Try removing the narrowest filter."
          />
        </Card>
      ) : (
        <>
          <section aria-label="Headline measures" className="grid gap-4 lg:grid-cols-3">
            <StatTile
              emphasis
              label={view.evidenceFacetActive ? "Matching your selection" : "Enabled"}
              value={formatPercent(headline.enablementRate)}
              denominator={`${formatInteger(headline.enabled)} of ${formatInteger(headline.inScope)} repositories in scope`}
              hint={
                <>
                  Repositories carrying at least one artifact that configures an AI coding tool,
                  divided by every repository in scope. Model SDKs used to build product features
                  and local AI policy documents are excluded — neither means a developer tool has
                  been set up.
                  {view.evidenceFacetActive ? (
                    <>
                      {" "}
                      An evidence filter is active. The denominator deliberately stays at the full{" "}
                      {formatInteger(headline.inScope)} repositories in scope rather than
                      collapsing to the {formatInteger(headline.matched)} that match — otherwise
                      every filtered view would read 100%.
                    </>
                  ) : null}
                  {headline.unscanned > 0 ? (
                    <>
                      {" "}
                      Among the {formatInteger(headline.inScope - headline.unscanned)} we could
                      fully read, the rate is {formatPercent(headline.rateAmongScanned)}.
                    </>
                  ) : null}
                </>
              }
              trend={
                view.evidenceFacetActive
                  ? `Denominator held at the full scope, not the ${formatInteger(headline.matched)} matching`
                  : undefined
              }
            />

            {/*
              This tile reports the *pace* of new enablements, not the enablement
              level. The arrow deliberately sits beside the word "Slowing" rather
              than beside the number: next to the value it read as "enablement is
              falling", which is a different — and here untrue — claim. The word
              carries the meaning so colour is not load-bearing.
            */}
            <StatTile
              label="Rollout pace"
              value={
                <span className="flex items-baseline gap-2">
                  {headline.velocityPerWeek.toFixed(1)}
                  <span className="text-[15px] font-normal text-muted">
                    newly enabled / week
                  </span>
                </span>
              }
              denominator={`${formatInteger(headline.newlyEnabledInWindow)} over ${windowWeeks} ${plural(windowWeeks, "week")}, averaged across the last 8`}
              hint={
                <>
                  Mean repositories newly enabled per week over the last eight sweeps, against{" "}
                  {headline.priorVelocityPerWeek.toFixed(1)} in the eight before.
                  <br />
                  <br />
                  This measures how fast the rollout is <em>adding</em> repositories, not how
                  many are enabled. A slowing pace still means repositories are being enabled
                  every week — just fewer than before. The enablement level itself only falls if
                  repositories lapse faster than new ones appear.
                </>
              }
              trend={
                <>
                  <TrendArrow delta={velocityDelta} />{" "}
                  <span className="font-medium text-ink">{paceWord}</span> — {paceDetail}.{" "}
                  {enabledDelta > 0
                    ? `Total enabled still rose by ${formatInteger(enabledDelta)} over the window.`
                    : enabledDelta < 0
                      ? `Total enabled fell by ${formatInteger(Math.abs(enabledDelta))} over the window.`
                      : "Total enabled was flat over the window."}
                </>
              }
            />

            <StatTile
              label="Confidence in the number"
              value={formatPercent(scan.coverage, 1)}
              denominator={`of the estate read on ${formatDate(scan.latestRunDate)}`}
              hint={
                <>
                  Coverage has never reached 100%: some repositories sit behind a token without
                  read access and fail every sweep. Those are reported as unknown, never as
                  &ldquo;no evidence&rdquo;. The full breakdown is on the Trends page.
                </>
              }
              trend={
                headline.unscanned > 0
                  ? `${formatInteger(headline.unscanned)} in this view could not be fully read`
                  : "No gaps in the current view"
              }
            />
          </section>

          {view.staleExcludedCount > 0 ? (
            <Notice
              tone="caution"
              title={`${formatInteger(view.staleExcludedCount)} dormant ${plural(view.staleExcludedCount, "repository", "repositories")} excluded — no push in ${filters.stalenessDays} ${plural(filters.stalenessDays, "day")}`}
              action={<IncludeStaleButton />}
            />
          ) : null}

          <Card>
            <CardHeader
              title="Enablement over time"
              description={`${formatPercent(series[0]?.rate ?? 0)} at the start of the window, ${formatPercent(series.at(-1)?.rate ?? 0)} now.`}
              actions={
                <Link
                  href="/trends"
                  className="text-[12px] font-medium text-accent hover:text-accent-hover"
                >
                  Trends →
                </Link>
              }
            />
            <div className="px-3 pb-3 pt-5">
              <AdoptionTrendChart points={series} height={272} />
            </div>
            <div className="border-t border-line px-5 py-4">
              <div className="mb-2.5 flex items-center gap-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                  Depth of configuration
                </h3>
                <InfoHint label="About adoption stages">
                  Derived from how many artifacts a repository carries, how many tool families they
                  span, and whether anyone has revised them. It describes the configuration, not
                  the people. Stage definitions are on the Methodology page.
                </InfoHint>
              </div>
              <StackedBar
                total={headline.inScope}
                segments={ADOPTION_STAGES.map((stage) => ({
                  key: stage,
                  label: ADOPTION_STAGE_LABEL[stage],
                  value: headline.byStage[stage],
                  color: STAGE_COLOR[stage],
                }))}
              />
            </div>
          </Card>

          <div className="grid items-start gap-4 lg:grid-cols-[1.25fr_1fr]">
            <Card>
              <CardHeader
                title="Where it stands"
                description={`The three largest business units by enablement, with the change over ${windowWeeks} ${plural(windowWeeks, "week")}.`}
                actions={
                  <Link
                    href="/portfolio"
                    className="text-[12px] font-medium text-accent hover:text-accent-hover"
                  >
                    Compare portfolio →
                  </Link>
                }
              />
              <ul className="divide-y divide-line">
                {orgs.slice(0, 3).map((org) => (
                  <li key={org.id} className="px-5 py-2.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-[12.5px] font-medium text-ink">
                        {org.label}
                      </span>
                      <span className="numeric flex shrink-0 items-baseline gap-3 text-[12.5px]">
                        <span className="text-ink">{formatPercent(org.rate, 0)}</span>
                        <span className="w-16 text-right text-[11px] text-faint">
                          {formatInteger(org.enabled)} / {formatInteger(org.total)}
                        </span>
                        <span
                          className={
                            org.delta && org.delta > 0
                              ? "w-10 text-right text-[11.5px] text-positive"
                              : "w-10 text-right text-[11.5px] text-faint"
                          }
                        >
                          {org.delta === null ? "" : formatDelta(org.delta, 0)}
                        </span>
                      </span>
                    </div>
                    <MeterBar className="mt-1.5" value={org.rate} max={1} />
                  </li>
                ))}
              </ul>
              <p className="border-t border-line px-5 py-2.5 text-[11.5px] text-faint">
                {formatInteger(Math.max(0, orgs.length - 3))} more business units, plus whitespace
                and concentration, on{" "}
                <Link href="/portfolio" className="text-accent hover:text-accent-hover">
                  Portfolio compare
                </Link>
                .
              </p>
            </Card>

            <Card>
              <CardHeader
                title="What teams configured"
                description="Repositories by tool family. One repository can appear in more than one row."
              />
              <ul className="divide-y divide-line">
                {topFamilies.map((entry) => (
                  <li key={entry.key} className="px-5 py-2.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: FAMILY_COLOR[entry.key] }}
                        />
                        <span className="truncate text-[12.5px] font-medium text-ink">
                          {TOOL_FAMILY_LABEL[entry.key]}
                        </span>
                        {TOOL_FAMILY_NOTE[entry.key] ? (
                          <Tooltip content={TOOL_FAMILY_NOTE[entry.key]}>
                            <button
                              type="button"
                              aria-label={`About ${TOOL_FAMILY_LABEL[entry.key]}`}
                              className="text-[10px] leading-none text-faint hover:text-muted"
                            >
                              ⓘ
                            </button>
                          </Tooltip>
                        ) : null}
                      </span>
                      <span className="numeric shrink-0 text-[12.5px] text-ink">
                        {formatInteger(entry.repositories)}
                      </span>
                    </div>
                    <MeterBar
                      className="mt-1.5"
                      value={entry.repositories}
                      max={topFamilies[0]?.repositories ?? 1}
                      color={FAMILY_COLOR[entry.key]}
                    />
                  </li>
                ))}
                {otherFamilies > 0 ? (
                  <li className="flex items-baseline justify-between gap-3 px-5 py-2.5">
                    <Link
                      href="/catalog"
                      className="text-[12.5px] text-muted hover:text-ink"
                    >
                      Other families
                    </Link>
                    <span className="numeric text-[12.5px] text-muted">
                      {formatInteger(otherFamilies)}
                    </span>
                  </li>
                ) : null}
              </ul>
            </Card>
          </div>
        </>
      )}

      <MeasurementScopeLine />
    </div>
  );
}
