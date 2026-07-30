import type { Metadata } from "next";
import Link from "next/link";

import { StackedBar } from "@/components/data/bar-list";
import { MeasurementScopeLine, Notice } from "@/components/data/notices";
import { ClearFiltersButton } from "@/components/filters/quick-actions";
import {
  Card,
  CardHeader,
  Caveat,
  EmptyState,
  MeterBar,
  PageHeading,
  TableScroller,
} from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { InfoHint } from "@/components/ui/tooltip";
import { formatDate } from "@/lib/dates";
import { loadPageView, type PageSearchParams } from "@/lib/page-data";
import {
  computePortfolio,
  rankByStrength,
  rankByWeakness,
  rankByWhitespace,
  type PortfolioUnit,
} from "@/lib/portfolio";
import { formatInteger, formatPercent, plural } from "@/lib/ui";

export const metadata: Metadata = { title: "Portfolio compare" };

/**
 * Portfolio Compare.
 *
 * The Overview answers "how far along is the estate". This page answers the two
 * questions that change a decision:
 *
 *   1. Where is the unconverted estate?  → whitespace, ranked by absolute headroom
 *   2. How fragile is the trend?         → concentration, as an effective group count
 *
 * Rankings use Wilson bounds so a small denominator cannot win on noise, and the
 * comparison is a real table rather than a chart with a bolted-on fallback.
 */
export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: PageSearchParams;
}) {
  const { dataset, view } = await loadPageView(searchParams);

  const byOrg = computePortfolio(dataset, view, "organization");
  const byGroup = computePortfolio(dataset, view, "group");
  const whitespace = rankByWhitespace(byGroup, 6);
  const weakest = rankByWeakness(byGroup, 5);
  const strongest = rankByStrength(byGroup, 5);
  const c = byGroup.concentration;

  if (view.scopeRepositories.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeading eyebrow="Portfolio compare" title="Where the opportunity and the risk sit" />
        <Card>
          <EmptyState
            title="Nothing to compare"
            description="No repository matches the current filters, so there is no portfolio to break down."
            action={<ClearFiltersButton />}
          />
        </Card>
      </div>
    );
  }

  const topWhitespace = whitespace[0];

  // The interpretation has to follow the measured index rather than a fixed
  // script. An index of 0.05 across 30 groups means enablement is broadly
  // spread — telling the reader it is fragile would assert a risk the data
  // contradicts, which is the same class of error as a rate without a
  // denominator.
  const concentrated = c.hhiNormalised > 0.35;
  const moderate = c.hhiNormalised > 0.15 && !concentrated;
  const effective = `${c.effectiveUnits.toFixed(1)} of ${formatInteger(c.unitCount)} groups`;
  const concentrationHeadline = concentrated
    ? `Enablement is concentrated — effectively ${effective}`
    : moderate
      ? `Enablement is moderately spread — effectively ${effective}`
      : `Enablement is broadly spread — effectively ${effective}`;

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Portfolio compare"
        title="Where the opportunity and the risk sit"
        lede={`Across ${formatInteger(c.unitCount)} groups holding ${formatInteger(c.totalInScope)} in-scope repositories, as of the sweep on ${formatDate(view.asOf)}.`}
      />

      {view.evidenceFacetActive ? (
        <Notice tone="info" title="An evidence filter is active">
          Denominators stay at the full in-scope population. Only the enabled counts narrow, so
          these figures read as &ldquo;how much of each group carries what you selected&rdquo;.
        </Notice>
      ) : null}

      <section aria-label="Portfolio headlines" className="grid gap-4 lg:grid-cols-3">
        <StatTile
          emphasis
          label="Unconverted estate"
          value={formatInteger(c.totalHeadroom)}
          denominator={`of ${formatInteger(c.totalReadable)} readable, in a population of ${formatInteger(c.totalInScope)}`}
          hint={
            <>
              <strong>Derived.</strong> Readable repositories minus those carrying current
              enablement evidence.
              <br />
              <br />
              The {formatInteger(c.totalUnknown)} repositories the latest sweep could not fully
              read are <strong>excluded</strong>. We did not look at them, so we cannot call them
              unconverted — they are unknown. The three parts partition the population exactly:{" "}
              {formatInteger(c.totalEnabled)} enabled + {formatInteger(c.totalHeadroom)} headroom +{" "}
              {formatInteger(c.totalUnknown)} unknown = {formatInteger(c.totalInScope)}.
              <br />
              <br />
              This is headroom a rollout could address. It says nothing about whether those teams
              should adopt, only that they have not.
            </>
          }
          trend={
            topWhitespace
              ? `Largest opportunity: ${topWhitespace.label}, ${formatInteger(topWhitespace.headroom)} unconverted · ${formatInteger(c.totalUnknown)} unknown held out`
              : `${formatInteger(c.totalUnknown)} unreadable repositories held out as unknown`
          }
        />

        <StatTile
          label="Concentration"
          value={c.effectiveUnits.toFixed(1)}
          denominator={`groups' worth, out of ${formatInteger(c.unitCount)} actual`}
          hint={
            <>
              <strong>Derived.</strong> The numbers-equivalent of a Herfindahl index over each
              group&rsquo;s share of enabled repositories: 1 ÷ Σ(share²). Four groups holding an
              equal quarter each score 4.0; the same total held mostly by one group scores near
              1.0. The gap between this figure and the actual group count is the fragility.
            </>
          }
          trend={`Top three hold ${formatPercent(c.top3Share, 0)} of all enabled repositories`}
        />

        <StatTile
          label="Groups with no evidence"
          value={formatInteger(c.emptyUnits)}
          denominator={`of ${formatInteger(c.unitCount)} groups in scope`}
          hint="Groups where no repository carries current enablement evidence. Repositories the sweep could not read are reported as unknown and are not counted as absence."
          trend={
            c.emptyUnits > 0
              ? "Entirely untouched by any tool family in this view"
              : "Every group shows at least some evidence"
          }
        />
      </section>

      <Notice tone={concentrated ? "caution" : "info"} title={concentrationHeadline}>
        Normalised concentration index {c.hhiNormalised.toFixed(2)} — 0 is evenly spread, 1 is
        everything in one group.
        {c.top3Labels.length > 0 ? (
          <>
            {" "}
            The three largest holders ({c.top3Labels.join(", ")}) account for{" "}
            {formatPercent(c.top3Share, 0)} of all enabled repositories.
          </>
        ) : null}{" "}
        {concentrated
          ? "The trend rests on a small number of groups: a reorganisation or a team move there would shift the enterprise figure more than anything happening elsewhere."
          : moderate
            ? "No single group dominates, though the leading few carry a noticeable share of the total."
            : "No single group dominates, so the enterprise figure does not rest on a handful of teams."}
      </Notice>

      <Card>
        <CardHeader
          title="Where the unconverted estate is"
          description={`Groups ranked by absolute headroom — readable repositories without current evidence. Repositories the sweep could not read are excluded: unknown is not opportunity. Ranked by headroom rather than rate, because a small group at a low rate is a rounding error. Groups under ${byGroup.minimumSize} repositories are excluded from ranking.`}
          actions={
            <Link
              href="/repositories"
              className="text-[12px] font-medium text-accent hover:text-accent-hover"
            >
              Explore →
            </Link>
          }
        />
        {whitespace.length === 0 ? (
          <EmptyState
            title="No group large enough to rank"
            description={`Every group in scope holds fewer than ${byGroup.minimumSize} repositories, which is too few to compare fairly.`}
          />
        ) : (
          <ul className="divide-y divide-line">
            {whitespace.map((unit) => (
              <li key={unit.id} className="px-5 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[12.5px] font-medium text-ink">
                    {unit.label}
                    {unit.parentLabel ? (
                      <span className="ml-1.5 text-[11px] font-normal text-faint">
                        {unit.parentLabel}
                      </span>
                    ) : null}
                  </span>
                  <span className="numeric flex shrink-0 items-baseline gap-3 text-[12.5px]">
                    <span className="font-medium text-ink">{formatInteger(unit.headroom)}</span>
                    <span className="w-28 text-right text-[11px] text-faint">
                      unconverted of {formatInteger(unit.readable)} readable
                    </span>
                    <span className="w-10 text-right text-[11px] text-muted">
                      {formatPercent(unit.rate, 0)}
                    </span>
                  </span>
                </div>
                {/* Bar length is unconverted count, so long means opportunity. */}
                <MeterBar
                  className="mt-1.5"
                  value={unit.headroom}
                  max={whitespace[0]?.headroom ?? 1}
                  color="var(--caution)"
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <RankCard
          title="Strongest, on the evidence we have"
          description="Ranked by the lower bound of a 95% Wilson interval on each group's rate. A small group has a wide interval, so it cannot top this list on a handful of repositories."
          units={strongest}
          boundLabel="at least"
          boundOf={(unit) => unit.rateLower}
          minimumSize={byGroup.minimumSize}
        />
        <RankCard
          title="Weakest, even read optimistically"
          description="Ranked by the upper bound of the same interval. Appearing here means even the most favourable reading of a group's evidence is low — not that it was unlucky with a small sample."
          units={weakest}
          boundLabel="at most"
          boundOf={(unit) => unit.rateUpper}
          minimumSize={byGroup.minimumSize}
        />
      </div>

      <Card>
        <CardHeader
          title="Share of enablement by business unit"
          description="How the enabled population divides across top-level groups. Segment width is share of all enabled repositories, not share of the estate."
        />
        <div className="px-5 py-4">
          <StackedBar
            total={byOrg.concentration.totalEnabled}
            segments={byOrg.units
              .filter((unit) => unit.enabled > 0)
              .sort((a, b) => b.enabled - a.enabled)
              .map((unit, index) => ({
                key: unit.id,
                label: unit.label,
                value: unit.enabled,
                color: `var(--tool-${(index % 8) + 1})`,
              }))}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Business unit comparison"
          description="Every top-level group, with its denominator on every row. Derived columns are marked."
        />
        <TableScroller>
          <table className="w-full min-w-[880px] border-collapse text-left text-[12.5px]">
            <caption className="sr-only">
              Business unit comparison of repository-visible AI enablement, showing repositories in
              scope, readable count, enabled count, rate over readable with its Wilson 95% interval, unconverted headroom, share
              of all enabled repositories, and repositories the latest sweep could not fully read
            </caption>
            <thead>
              <tr className="border-b border-line bg-sunken text-[11px] uppercase tracking-[0.05em] text-muted">
                <th scope="col" className="px-5 py-2 font-medium">Business unit</th>
                <th scope="col" className="px-3 py-2 font-medium">In scope</th>
                <th scope="col" className="px-3 py-2 font-medium">Enabled</th>
                <th scope="col" className="px-3 py-2 font-medium">
                  <span className="flex items-center gap-1">
                    Rate
                    <InfoHint label="About the rate">
                      Enabled divided by <strong>readable</strong> repositories — evidence over
                      what we could actually observe. Against the full in-scope population the
                      figure is lower; both denominators are on the row.
                    </InfoHint>
                  </span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">Readable</th>
                <th scope="col" className="px-3 py-2 font-medium">
                  <span className="flex items-center gap-1">
                    95% interval
                    <InfoHint label="About the interval">
                      Wilson score interval on the rate. Its width is a function of how many
                      repositories the group holds — wide means we know little, not that the group
                      is volatile.
                    </InfoHint>
                  </span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  <span className="flex items-center gap-1">
                    Headroom
                    <InfoHint label="About headroom">
                      Derived: readable minus enabled. Repositories the sweep could not read are excluded, so headroom is a floor rather than a total.
                    </InfoHint>
                  </span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  <span className="flex items-center gap-1">
                    Share of enabled
                    <InfoHint label="About share of enabled">
                      Derived: this group&rsquo;s enabled repositories divided by every enabled
                      repository in scope. The ± figure compares that with the group&rsquo;s share
                      of the estate — positive means it punches above its size.
                    </InfoHint>
                  </span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">Not fully read</th>
              </tr>
            </thead>
            <tbody>
              {byOrg.units.map((unit) => (
                <tr key={unit.id} className="border-b border-line last:border-b-0">
                  <th scope="row" className="px-5 py-2.5 font-medium text-ink">
                    {unit.label}
                    {unit.parentLabel ? (
                      <span className="ml-1.5 text-[11px] font-normal text-faint">
                        {unit.parentLabel}
                      </span>
                    ) : null}
                  </th>
                  <td className="numeric px-3 py-2.5 text-muted">{formatInteger(unit.total)}</td>
                  <td className="numeric px-3 py-2.5 text-ink">{formatInteger(unit.enabled)}</td>
                  <td className="numeric px-3 py-2.5 text-ink">
                    {formatPercent(unit.rate, 0)}
                    <span className="ml-1.5 text-[11px] text-faint">
                      {formatPercent(unit.ratePopulation, 0)} of all
                    </span>
                  </td>
                  <td className="numeric px-3 py-2.5 text-muted">{formatInteger(unit.readable)}</td>
                  <td className="numeric px-3 py-2.5 text-faint">
                    {formatPercent(unit.rateLower, 0)} – {formatPercent(unit.rateUpper, 0)}
                  </td>
                  <td className="numeric px-3 py-2.5 text-caution">
                    {formatInteger(unit.headroom)}
                  </td>
                  <td className="numeric px-3 py-2.5 text-muted">
                    {formatPercent(unit.shareOfEnabled, 0)}
                    <span
                      className={
                        unit.representationGap >= 0
                          ? "ml-1.5 text-[11px] text-positive"
                          : "ml-1.5 text-[11px] text-critical"
                      }
                    >
                      {unit.representationGap >= 0 ? "+" : "−"}
                      {formatPercent(Math.abs(unit.representationGap), 0)}
                    </span>
                  </td>
                  <td className="numeric px-3 py-2.5 text-muted">
                    {unit.unscanned > 0 ? formatInteger(unit.unscanned) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroller>
      </Card>

      <Caveat>
        Headroom, share of enabled, the representation gap, the concentration index and its
        effective-group equivalent are all <strong>derived</strong> from the same repository counts
        shown beside them. None is supplied by GitLab. Repositories the latest sweep could not read
        are held out as unknown rather than counted as unconverted, so headroom is a floor. Per unit, enabled + headroom + unknown = repositories in scope.
      </Caveat>

      <MeasurementScopeLine />
    </div>
  );
}

function RankCard({
  title,
  description,
  units,
  boundLabel,
  boundOf,
  minimumSize,
}: {
  title: string;
  description: string;
  units: PortfolioUnit[];
  boundLabel: string;
  boundOf: (unit: PortfolioUnit) => number;
  minimumSize: number;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      {units.length === 0 ? (
        <EmptyState
          title="Not enough to rank"
          description={`No group in scope holds at least ${minimumSize} repositories.`}
        />
      ) : (
        <ul className="divide-y divide-line">
          {units.map((unit) => (
            <li key={unit.id} className="flex items-baseline justify-between gap-3 px-5 py-2.5">
              <span className="min-w-0 truncate text-[12.5px] text-ink">
                {unit.label}
                {unit.parentLabel ? (
                  <span className="ml-1.5 text-[11px] text-faint">{unit.parentLabel}</span>
                ) : null}
              </span>
              <span className="numeric shrink-0 text-right">
                <span className="text-[12.5px] font-medium text-ink">
                  {formatPercent(unit.rate, 0)}
                </span>
                <span className="ml-2 text-[11px] text-faint">
                  {boundLabel} {formatPercent(boundOf(unit), 0)} · {formatInteger(unit.enabled)} of{" "}
                  {formatInteger(unit.total)} {plural(unit.total, "repo", "repos")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
