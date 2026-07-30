"use client";

import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatDate, formatDateShort } from "@/lib/dates";
import type { AdoptionPoint } from "@/lib/metrics";
import { TOOL_FAMILY_LABEL, type ToolFamily } from "@/lib/types";
import { FAMILY_COLOR, formatInteger, formatPercent } from "@/lib/ui";

/**
 * Charts.
 *
 * Every chart is paired with a screen-reader table carrying the same numbers.
 * A colour-coded trend line is not information an assistive technology user can
 * reach, and the underlying series is small enough to expose in full.
 */

function ChartFrame({
  label,
  description,
  height,
  children,
  table,
}: {
  label: string;
  description: string;
  height: number;
  children: ReactNode;
  table?: ReactNode;
}) {
  return (
    <>
      <figure role="group" aria-label={label} className="m-0">
        <div style={{ height }} aria-hidden="true">
          {children}
        </div>
        <figcaption className="sr-only">{description}</figcaption>
      </figure>
      {table ? <div className="sr-only">{table}</div> : null}
    </>
  );
}

function TooltipShell({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <div className="rounded-md border border-line bg-raised px-2.5 py-2 pop-shadow">
      <p className="mb-1 text-[11px] font-semibold text-ink">{title}</p>
      <dl className="space-y-0.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt className="text-[11.5px] text-muted">{label}</dt>
            <dd className="numeric text-[11.5px] font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const AXIS = { stroke: "var(--line)", tickLine: false, axisLine: false } as const;

// ---------------------------------------------------------------------------
// Adoption over time
// ---------------------------------------------------------------------------

export function AdoptionTrendChart({
  points,
  height = 260,
}: {
  points: AdoptionPoint[];
  height?: number;
}) {
  return (
    <ChartFrame
      label="Repository-visible AI enablement over time"
      description={`Weekly share of in-scope repositories carrying at least one AI-tool artifact, from ${formatDate(points[0]?.date ?? "")} to ${formatDate(points.at(-1)?.date ?? "")}.`}
      height={height}
      table={<SeriesTable points={points} />}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="rateFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            {...AXIS}
            minTickGap={44}
            tickFormatter={(value: string) => formatDateShort(value)}
          />
          <YAxis
            {...AXIS}
            width={52}
            tickFormatter={(value: number) => `${Math.round(value * 100)}%`}
            domain={[0, "auto"]}
          />
          <RechartsTooltip
            cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              const point = active ? (payload?.[0]?.payload as AdoptionPoint | undefined) : null;
              if (!point) return null;
              return (
                <TooltipShell
                  title={formatDate(point.date)}
                  rows={[
                    ["Enablement rate", formatPercent(point.rate)],
                    ["Repositories with evidence", formatInteger(point.enabled)],
                    ["Repositories in scope", formatInteger(point.inScope)],
                    ["Newly enabled that week", formatInteger(point.newlyEnabled)],
                  ]}
                />
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="rate"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="url(#rateFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

function SeriesTable({ points }: { points: AdoptionPoint[] }) {
  return (
    <table>
      <caption>Weekly enablement rate</caption>
      <thead>
        <tr>
          <th scope="col">Week starting</th>
          <th scope="col">Repositories with evidence</th>
          <th scope="col">Repositories in scope</th>
          <th scope="col">Rate</th>
        </tr>
      </thead>
      <tbody>
        {points.map((point) => (
          <tr key={point.date}>
            <th scope="row">{formatDate(point.date)}</th>
            <td>{point.enabled}</td>
            <td>{point.inScope}</td>
            <td>{formatPercent(point.rate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------------------
// Tool mix over time
// ---------------------------------------------------------------------------

export function FamilyTrendChart({
  points,
  families,
  height = 280,
}: {
  points: AdoptionPoint[];
  families: ToolFamily[];
  height?: number;
}) {
  const data = points.map((point) => ({
    date: point.date,
    ...Object.fromEntries(families.map((family) => [family, point.byFamily[family] ?? 0])),
  }));

  return (
    <ChartFrame
      label="Repositories by tool family over time"
      description="Stacked count of repositories carrying at least one artifact from each tool family, by week. A repository running two tools appears in both bands."
      height={height}
      table={
        <table>
          <caption>Repositories by tool family, by week</caption>
          <thead>
            <tr>
              <th scope="col">Week starting</th>
              {families.map((family) => (
                <th key={family} scope="col">
                  {TOOL_FAMILY_LABEL[family]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.date}>
                <th scope="row">{formatDate(point.date)}</th>
                {families.map((family) => (
                  <td key={family}>{point.byFamily[family] ?? 0}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -14 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            {...AXIS}
            minTickGap={44}
            tickFormatter={(value: string) => formatDateShort(value)}
          />
          <YAxis {...AXIS} width={44} allowDecimals={false} />
          <RechartsTooltip
            cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null;
              return (
                <TooltipShell
                  title={formatDate(String(label))}
                  rows={[...payload]
                    .reverse()
                    .filter((entry) => Number(entry.value) > 0)
                    .map((entry) => [
                      TOOL_FAMILY_LABEL[entry.dataKey as ToolFamily] ?? String(entry.dataKey),
                      formatInteger(Number(entry.value)),
                    ])}
                />
              );
            }}
          />
          {families.map((family) => (
            <Area
              key={family}
              type="monotone"
              dataKey={family}
              stackId="families"
              stroke={FAMILY_COLOR[family]}
              strokeWidth={1}
              fill={FAMILY_COLOR[family]}
              fillOpacity={0.62}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

// ---------------------------------------------------------------------------
// Artifact churn
// ---------------------------------------------------------------------------

export function ChurnChart({ points, height = 200 }: { points: AdoptionPoint[]; height?: number }) {
  const data = points.map((point) => ({
    date: point.date,
    added: point.artifactsAdded,
    updated: point.artifactsUpdated,
    removed: -point.artifactsRemoved,
    removedAbs: point.artifactsRemoved,
  }));

  return (
    <ChartFrame
      label="Artifact additions, revisions and removals by week"
      description="Artifacts added and revised above the axis, removed below it. Removals are the signal that a team tried a tool and stopped."
      height={height}
      table={
        <table>
          <caption>Artifact churn by week</caption>
          <thead>
            <tr>
              <th scope="col">Week starting</th>
              <th scope="col">Added</th>
              <th scope="col">Revised</th>
              <th scope="col">Removed</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.date}>
                <th scope="row">{formatDate(point.date)}</th>
                <td>{point.artifactsAdded}</td>
                <td>{point.artifactsUpdated}</td>
                <td>{point.artifactsRemoved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }} stackOffset="sign">
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            {...AXIS}
            minTickGap={44}
            tickFormatter={(value: string) => formatDateShort(value)}
          />
          <YAxis {...AXIS} width={44} allowDecimals={false} />
          <RechartsTooltip
            cursor={{ fill: "var(--surface-sunken)" }}
            content={({ active, payload, label }) => {
              const row = active
                ? (payload?.[0]?.payload as (typeof data)[number] | undefined)
                : null;
              if (!row) return null;
              return (
                <TooltipShell
                  title={formatDate(String(label))}
                  rows={[
                    ["Artifacts added", formatInteger(row.added)],
                    ["Artifacts revised", formatInteger(row.updated)],
                    ["Artifacts removed", formatInteger(row.removedAbs)],
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="added" stackId="churn" fill="var(--positive)" isAnimationActive={false} />
          <Bar
            dataKey="updated"
            stackId="churn"
            fill="var(--accent)"
            fillOpacity={0.55}
            isAnimationActive={false}
          />
          <Bar dataKey="removed" stackId="churn" fill="var(--critical)" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

// ---------------------------------------------------------------------------
// Scan coverage
// ---------------------------------------------------------------------------

export function CoverageChart({
  series,
  degraded,
  height = 180,
}: {
  series: Array<{ date: string; coverage: number; failed: number; partial: number }>;
  degraded: Array<{ date: string; reason: string }>;
  height?: number;
}) {
  const degradedByDate = new Map(degraded.map((run) => [run.date, run.reason]));

  return (
    <ChartFrame
      label="Scan coverage over time"
      description="Share of attempted repositories the scanner could read each week. Marked points are runs degraded by a platform problem."
      height={height}
      table={
        <table>
          <caption>Scan coverage by week</caption>
          <thead>
            <tr>
              <th scope="col">Week starting</th>
              <th scope="col">Coverage</th>
              <th scope="col">Failed</th>
              <th scope="col">Partial</th>
            </tr>
          </thead>
          <tbody>
            {series.map((row) => (
              <tr key={row.date}>
                <th scope="row">{formatDate(row.date)}</th>
                <td>{formatPercent(row.coverage, 2)}</td>
                <td>{row.failed}</td>
                <td>{row.partial}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 12, right: 10, bottom: 0, left: -8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            {...AXIS}
            minTickGap={44}
            tickFormatter={(value: string) => formatDateShort(value)}
          />
          <YAxis
            {...AXIS}
            width={50}
            domain={[0.85, 1]}
            tickFormatter={(value: number) => `${(value * 100).toFixed(0)}%`}
          />
          <RechartsTooltip
            cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              const row = active
                ? (payload?.[0]?.payload as (typeof series)[number] | undefined)
                : null;
              if (!row) return null;
              const reason = degradedByDate.get(row.date);
              return (
                <div className="max-w-xs">
                  <TooltipShell
                    title={formatDate(row.date)}
                    rows={[
                      ["Coverage", formatPercent(row.coverage, 2)],
                      ["Failed", formatInteger(row.failed)],
                      ["Partial", formatInteger(row.partial)],
                    ]}
                  />
                  {reason ? (
                    <p className="mt-1 rounded-md border border-caution/40 bg-caution-soft px-2 py-1.5 text-[11px] leading-relaxed text-ink">
                      {reason}
                    </p>
                  ) : null}
                </div>
              );
            }}
          />
          <Line
            type="monotone"
            dataKey="coverage"
            stroke="var(--positive)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          {degraded.map((run) => {
            const point = series.find((row) => row.date === run.date);
            if (!point) return null;
            return (
              <ReferenceDot
                key={run.date}
                x={run.date}
                y={point.coverage}
                r={4}
                fill="var(--critical)"
                stroke="var(--surface)"
                strokeWidth={2}
                isFront
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

// ---------------------------------------------------------------------------
// Sparkline
// ---------------------------------------------------------------------------

export function Sparkline({
  values,
  color = "var(--accent)",
  height = 32,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  const data = values.map((value, index) => ({ index, value }));
  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            fill="url(#sparkFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
