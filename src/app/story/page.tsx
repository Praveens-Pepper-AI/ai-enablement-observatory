import type { Metadata } from "next";
import Link from "next/link";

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
} from "@/components/ui/primitives";
import { StatTile } from "@/components/ui/stat";
import { formatDate } from "@/lib/dates";
import { serializeFilters } from "@/lib/filters";
import { loadPageView, type PageSearchParams } from "@/lib/page-data";
import {
  MATRIX_COLUMNS,
  MATRIX_ROWS,
  STAGE_LEVEL,
  computeAdoptionStory,
  type AdoptionStory,
  type MatrixColumn,
  type MatrixRow,
  type RepositoryMovement,
} from "@/lib/story";
import {
  ADOPTION_STAGES,
  ADOPTION_STAGE_LABEL,
  type AdoptionStage,
} from "@/lib/types";
import { STAGE_CHIP, cn, formatDelta, formatInteger, formatPercent, plural } from "@/lib/ui";

export const metadata: Metadata = { title: "Adoption story" };

/**
 * The adoption story.
 *
 * One question, asked once: which repositories changed stage between two sweeps,
 * and which ones we could not see. Everything on this page is a count of
 * repositories moving between configuration stages — never a measure of how much
 * anybody used a tool, and never a per-developer figure.
 *
 * Three things this page deliberately does not do:
 *
 *  - It does not report acceleration. A second derivative over weekly counts in
 *    the tens is noise with a decimal point, and it fails a five-second read.
 *  - It does not draw a flow diagram. A transition matrix is the same
 *    information in a form a keyboard and a screen reader can both work through.
 *  - It does not treat a repository that appeared during the period as
 *    progress. The estate growing is not the estate maturing.
 */
export default async function StoryPage({ searchParams }: { searchParams: PageSearchParams }) {
  const { dataset, filters, view } = await loadPageView(searchParams);
  const story = computeAdoptionStory(dataset, view);

  if (view.scopeRepositories.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeading eyebrow="Adoption story" title="What moved between stages" />
        <Card>
          <EmptyState
            title="Nothing to follow"
            description="No repository matches the current filters, so there is no movement to report."
            action={<ClearFiltersButton />}
          />
        </Card>
      </div>
    );
  }

  if (!story) {
    return (
      <div className="space-y-5">
        <PageHeading eyebrow="Adoption story" title="What moved between stages" />
        <Card>
          <EmptyState
            title="One sweep is not a story"
            description="Movement needs two sweeps to compare. The selected window contains only one, so widen it before asking what changed."
            action={<ClearFiltersButton />}
          />
        </Card>
      </div>
    );
  }

  const { period, counts, matrix } = story;
  const params = serializeFilters(filters);
  const repositoryHref = (repositoryId: string): string => {
    const next = new URLSearchParams(params);
    next.set("repo", repositoryId);
    return `/repositories?${next.toString()}`;
  };

  const progressed = story.movements.filter((movement) => movement.kind === "progressed");
  const regressed = story.movements.filter((movement) => movement.kind === "regressed");
  const denominator = `of ${formatInteger(story.inScope)} ${plural(story.inScope, "repository", "repositories")} in scope`;

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow="Adoption story"
        title="What moved between stages"
        lede={
          <>
            Comparing the sweep on {formatDate(period.startDate)} with{" "}
            {formatDate(period.endDate)} — {period.spanSweeps} weekly{" "}
            {plural(period.spanSweeps, "sweep")} — across{" "}
            {formatInteger(story.inScope)} repositories in scope. A stage describes how
            deeply an AI coding tool is <em>configured</em> in a repository, so movement here
            is movement in configuration, not in anyone&rsquo;s activity.
          </>
        }
      >
        <Link
          href="/trends"
          className="text-[12px] font-medium text-accent hover:text-accent-hover"
        >
          Trends →
        </Link>
      </PageHeading>

      {view.isHistoricalView ? (
        <Notice tone="info" title={`Story told as at ${formatDate(view.asOf)}`}>
          Both endpoints are reconstructed from the observation log up to that sweep, and the
          population is the estate as it stood then.
        </Notice>
      ) : null}

      {story.evidenceFacetActive ? (
        <Notice
          tone="info"
          title={`Counting the ${formatInteger(story.matched)} ${plural(story.matched, "repository", "repositories")} that match the active evidence filters`}
        >
          The denominator stays at the full {formatInteger(story.inScope)} repositories in
          scope. Narrowing the evidence answers &ldquo;how much of the estate moved on this
          basis&rdquo;, never &ldquo;100% of it moved&rdquo;.
        </Notice>
      ) : null}

      <section
        aria-label="Net movement over the period"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        <StatTile
          emphasis
          label="Progressed"
          value={formatInteger(counts.progressed)}
          denominator={denominator}
          hint="Repositories that stood at a deeper configuration stage at the end sweep than at the start, and that we could read on both. Deeper means more artifacts, more tool families, or a revision history — never more usage."
          trend={`${formatPercent(story.inScope === 0 ? 0 : counts.progressed / story.inScope, 1)} of the estate in scope moved up at least one stage`}
        />
        <StatTile
          label="Stalled"
          value={formatInteger(counts.stalled)}
          denominator={denominator}
          hint="Same stage at both sweeps. Most of these have no evidence at either end — a repository that has never configured anything is stalled in exactly the same sense as one that stopped deepening."
          trend={
            matrix.cells.none.none === 0
              ? "Every one of them already carried evidence at both sweeps"
              : `${formatInteger(matrix.cells.none.none)} of them carry no evidence at either sweep`
          }
        />
        <StatTile
          label="Regressed"
          value={formatInteger(counts.regressed)}
          denominator={denominator}
          hint="Repositories at a shallower stage than they were, including those that removed every artifact and lapsed. Removing configuration is treated as a step below never having had it: it is evidence of abandonment rather than absence."
          trend={
            counts.regressed === 0
              ? "No repository lost ground over this period"
              : // Counted from the comparable block only: a repository that is
                // lapsed now but was unreadable at the start sweep is an unknown
                // transition, not a regression we watched happen.
                `${formatInteger(matrix.netByStage.lapsed.end - matrix.cells.lapsed.lapsed)} of them removed every artifact they had`
          }
        />
        <StatTile
          label="Newly in scope"
          value={formatInteger(counts.arrived)}
          denominator={denominator}
          hint="Repositories created after the start sweep. They have no earlier stage to be compared against, so they are counted here rather than folded into progression — an estate that grows is not an estate that matured."
          trend={
            counts.arrived === 0
              ? "No repository entered scope during this period"
              : story.arrivedUnreadableNow > 0
                ? `${formatInteger(story.arrivedUnreadableNow)} could not be read on the end sweep`
                : `${formatInteger(matrix.cells.arrived.none)} arrived carrying no evidence`
          }
        />
        <StatTile
          label="Unknown"
          value={formatInteger(counts.unknown)}
          denominator={denominator}
          hint="A sweep at one end of the period failed, was skipped, or read only part of the file tree. We carry the last state we did see forward so the repository does not vanish, but we make no claim about whether it moved. These are never counted as “no evidence” and never as a regression."
          trend={
            counts.unknown > counts.progressed
              ? `More than the ${formatInteger(counts.progressed)} that progressed — read every movement figure here as a floor`
              : `${formatPercent(story.inScope === 0 ? 0 : counts.unknown / story.inScope, 1)} of the estate in scope could not be checked`
          }
        />
      </section>

      <Card>
        <CardHeader
          title="Where repositories started, and where they ended"
          description={
            // No spatial claim about the matrix can be true. The table is laid
            // out in ADOPTION_STAGES order for readability, while direction
            // comes from STAGE_LEVEL, where `lapsed` ranks below `none` — so
            // Experimenting → Lapsed renders to the *right* of the diagonal and
            // is still a regression. Direction is carried by the tint and by
            // per-cell assistive text, never by position.
            <>
              Rows are the stage on {formatDate(period.startDate)}; columns the stage on{" "}
              {formatDate(period.endDate)}. The diagonal — a stage meeting itself — is the{" "}
              {formatInteger(counts.stalled)} that did not move. Green cells moved deeper, red
              cells moved back, and every cell names its direction for screen readers, so the
              tint is never the only signal. Lapsed is listed last for readability but ranks
              below No evidence, so a move into it is a step back wherever the column falls.
            </>
          }
        />
        <TableScroller>
          <TransitionTable story={story} />
        </TableScroller>

        <div className="border-t border-line px-5 py-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            Net change per stage, across the {formatInteger(matrix.comparable)} repositories
            readable at both sweeps
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
            {ADOPTION_STAGES.map((stage) => {
              const entry = matrix.netByStage[stage];
              return (
                <li key={stage} className="flex items-baseline gap-1.5">
                  <span className="text-[11.5px] text-muted">
                    {ADOPTION_STAGE_LABEL[stage]}
                  </span>
                  <span className="numeric text-[11.5px] text-faint">
                    {formatInteger(entry.start)} → {formatInteger(entry.end)}
                  </span>
                  {/*
                    Deliberately not tinted good or bad. A falling
                    *Experimenting* count is the shape maturation takes — those
                    repositories mostly moved up to *Active* — so colouring the
                    minus sign red would assert a judgment the data does not
                    support. The sign carries the direction; the matrix above
                    carries where they went.
                  */}
                  <span
                    className={cn(
                      "numeric text-[11.5px] font-medium",
                      entry.delta === 0 ? "text-faint" : "text-ink",
                    )}
                  >
                    {formatDelta(entry.delta, 0)}
                  </span>
                </li>
              );
            })}
          </ul>
          <Caveat className="mt-2.5">
            Both sides count the same repositories, so these deltas sum to zero — they describe
            movement between stages, not growth of the estate. Arrivals and unknown transitions
            are excluded from this line and reported in their own row and column above.
          </Caveat>
        </div>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MovementList
          title="Deepened the most"
          description={`Largest steps up the ladder between the two sweeps. ${formatInteger(progressed.length)} ${plural(progressed.length, "repository", "repositories")} progressed in total.`}
          movements={progressed.slice(0, 8)}
          hrefFor={repositoryHref}
          emptyMessage="No repository progressed over this period."
        />
        <MovementList
          title="Lost ground"
          description={
            regressed.length === 0
              ? "Nothing moved backwards over this period."
              : `Every repository at a shallower stage than it was. These are the conversations worth having — ${formatInteger(regressed.length)} of ${formatInteger(matrix.comparable)} readable at both sweeps.`
          }
          movements={regressed.slice(0, 8)}
          hrefFor={repositoryHref}
          emptyMessage="No repository lost ground over this period."
        />
      </div>

      <Card>
        <CardHeader title="What this period can and cannot tell you" />
        <div className="space-y-2 px-5 py-4 text-[12px] leading-relaxed text-muted">
          <p>
            <strong className="font-medium text-ink">
              {formatInteger(counts.unknown)} of {formatInteger(story.matched)} transitions are
              unknown.
            </strong>{" "}
            {formatInteger(matrix.rowTotals.unreadable)} could not be read on{" "}
            {formatDate(period.startDate)} and {formatInteger(matrix.columnTotals.unreadable)}{" "}
            could not be read on {formatDate(period.endDate)}. A sweep that fails, is skipped,
            or truncates the file tree cannot prove an artifact is absent, so we carry the last
            state we saw and decline to call the transition.
          </p>
          <p>
            {period.fromFilter ? (
              <>
                The period starts where the evidence-window filter puts it.{" "}
                {period.startReadabilityRetained ? (
                  <>Per-repository scan detail is retained for that sweep.</>
                ) : (
                  <>
                    Per-repository scan detail is not retained that far back, so{" "}
                    {formatInteger(story.startReadabilityUnrecorded)} transitions are shown
                    without their start-sweep readability being verifiable. That is a weaker
                    claim than &ldquo;we read them&rdquo;, and it is not the same as unknown.
                  </>
                )}
              </>
            ) : (
              <>
                The period defaults to the last {period.spanSweeps} sweeps because
                per-repository scan detail is only retained for the most recent runs. A longer
                comparison is available by setting the evidence window, at the cost of no longer
                being able to verify what the earlier sweep could read.
              </>
            )}
          </p>
          <p>
            Stage is derived from artifacts and their revision history alone — how many, from
            how many tool families, and whether anyone has come back to edit them. A repository
            can sit at <em>Embedded</em> and be dormant, and a team can use a tool every day
            through their own editor and never appear here at all.
          </p>
        </div>
      </Card>

      <MeasurementScopeLine />
    </div>
  );
}

// ---------------------------------------------------------------------------

const ROW_LABEL: Record<MatrixRow, string> = {
  ...ADOPTION_STAGE_LABEL,
  unreadable: "Not readable then",
  arrived: "Entered scope",
};

const COLUMN_LABEL: Record<MatrixColumn, string> = {
  ...ADOPTION_STAGE_LABEL,
  unreadable: "Not readable now",
};

function isStage(key: MatrixRow | MatrixColumn): key is AdoptionStage {
  return key !== "unreadable" && key !== "arrived";
}

/**
 * The transition matrix as a real data table.
 *
 * Row and column headers carry `scope`, so a screen reader announces each cell
 * as "Experimenting, Active, 22" without any of the parallel description a flow
 * diagram would need. The direction word is in the cell as assistive text
 * rather than only in the tint, so nothing here depends on colour.
 */
function TransitionTable({ story }: { story: AdoptionStory }) {
  const { matrix, period } = story;

  return (
    <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
      <caption className="sr-only">
        Repositories by adoption stage on {formatDate(period.startDate)} (rows) and on{" "}
        {formatDate(period.endDate)} (columns).
      </caption>
      <thead>
        <tr className="border-b border-line bg-sunken text-[11px] uppercase tracking-[0.05em] text-muted">
          <th scope="col" className="px-5 py-2 font-medium">
            Then ↓ / now →
          </th>
          {MATRIX_COLUMNS.map((column) => (
            <th
              key={column}
              scope="col"
              className={cn(
                "px-3 py-2 text-right font-medium",
                column === "unreadable" && "border-l border-line",
              )}
            >
              {COLUMN_LABEL[column]}
            </th>
          ))}
          <th scope="col" className="border-l border-line px-5 py-2 text-right font-medium">
            Total
          </th>
        </tr>
      </thead>

      <tbody>
        {MATRIX_ROWS.map((row) => (
          <tr
            key={row}
            className={cn(
              "border-b border-line last:border-b-0",
              !isStage(row) && "bg-sunken/50",
            )}
          >
            <th
              scope="row"
              className="whitespace-nowrap px-5 py-2 text-left text-[12px] font-medium text-ink"
            >
              {ROW_LABEL[row]}
            </th>
            {MATRIX_COLUMNS.map((column) => (
              <MatrixCell
                key={column}
                row={row}
                column={column}
                value={matrix.cells[row][column]}
              />
            ))}
            <td className="numeric border-l border-line px-5 py-2 text-right font-medium text-ink">
              {formatInteger(matrix.rowTotals[row])}
            </td>
          </tr>
        ))}
      </tbody>

      <tfoot>
        <tr className="border-t border-line-strong bg-sunken">
          <th scope="row" className="px-5 py-2 text-left text-[12px] font-medium text-ink">
            Total
          </th>
          {MATRIX_COLUMNS.map((column) => (
            <td
              key={column}
              className={cn(
                "numeric px-3 py-2 text-right font-medium text-ink",
                column === "unreadable" && "border-l border-line",
              )}
            >
              {formatInteger(matrix.columnTotals[column])}
            </td>
          ))}
          <td className="numeric border-l border-line px-5 py-2 text-right font-semibold text-ink">
            {formatInteger(matrix.total)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

function MatrixCell({
  row,
  column,
  value,
}: {
  row: MatrixRow;
  column: MatrixColumn;
  value: number;
}) {
  const comparable = isStage(row) && isStage(column);
  const delta = comparable ? STAGE_LEVEL[column] - STAGE_LEVEL[row] : 0;

  const direction =
    column === "unreadable"
      ? "not readable on the end sweep"
      : row === "arrived"
        ? "entered scope during the period"
        : row === "unreadable"
          ? "not readable on the start sweep"
          : delta > 0
            ? "progressed"
            : delta < 0
              ? "regressed"
              : "unchanged";

  return (
    <td
      className={cn(
        "numeric px-3 py-2 text-right",
        column === "unreadable" && "border-l border-line",
        value === 0
          ? "text-faint"
          : !comparable
            ? "text-muted"
            : delta > 0
              ? "bg-positive-soft font-medium text-ink"
              : delta < 0
                ? "bg-critical-soft font-medium text-ink"
                : "text-muted",
      )}
    >
      {value === 0 ? (
        <span aria-hidden="true">—</span>
      ) : (
        <>
          {formatInteger(value)}
          <span className="sr-only"> {direction}</span>
        </>
      )}
      {value === 0 ? <span className="sr-only">0</span> : null}
    </td>
  );
}

// ---------------------------------------------------------------------------

function MovementList({
  title,
  description,
  movements,
  hrefFor,
  emptyMessage,
}: {
  title: string;
  description: string;
  movements: RepositoryMovement[];
  hrefFor: (repositoryId: string) => string;
  emptyMessage: string;
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      {movements.length === 0 ? (
        <p className="px-5 py-8 text-center text-[12.5px] text-faint">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-line">
          {movements.map((movement) => (
            // `relative` keeps the assistive-text span's containing block inside
            // the row, so a visually hidden element can never widen the page.
            <li key={movement.repositoryId} className="relative">
              <Link
                href={hrefFor(movement.repositoryId)}
                className="block px-5 py-2.5 transition-colors hover:bg-sunken focus-visible:bg-sunken"
              >
                <span className="block truncate text-[12.5px] font-medium text-ink">
                  {movement.path}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Chip className={STAGE_CHIP[movement.from ?? "none"]}>
                    {ADOPTION_STAGE_LABEL[movement.from ?? "none"]}
                  </Chip>
                  <span aria-hidden="true" className="text-faint">
                    →
                  </span>
                  <span className="sr-only">moved to</span>
                  <Chip className={STAGE_CHIP[movement.to]}>
                    {ADOPTION_STAGE_LABEL[movement.to]}
                  </Chip>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
