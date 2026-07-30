import { Chip, Divider, Field } from "@/components/ui/primitives";
import { formatDate, formatRelativeDays } from "@/lib/dates";
import type { ArtifactEvidence, RepositoryDetail } from "@/lib/repository-detail";
import {
  ADOPTION_STAGE_DESCRIPTION,
  ADOPTION_STAGE_LABEL,
  CONFIDENCE_LABEL,
  DETECTION_METHOD_LABEL,
  EVIDENCE_CATEGORY_LABEL,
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
  formatBytes,
  formatInteger,
  plural,
} from "@/lib/ui";

/**
 * Server-rendered contents of the evidence drawer.
 *
 * This is the screen that has to survive a sceptical engineer asking "how do
 * you know?". Every claim is traced to a path, a commit, a scan run and a
 * catalogue entry, and the caveats travel with the evidence rather than living
 * in a separate help page.
 */
export function EvidenceContent({ detail }: { detail: RepositoryDetail }) {
  const { repository, summary, ownership, artifacts, scanHistory, groupChain } = detail;
  const enablement = artifacts.filter((entry) => !entry.contextual);
  const contextual = artifacts.filter((entry) => entry.contextual);

  return (
    <div>
      <section className="px-5 py-4">
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <Chip className={STAGE_CHIP[summary.stage]} title={ADOPTION_STAGE_DESCRIPTION[summary.stage]}>
            {ADOPTION_STAGE_LABEL[summary.stage]}
          </Chip>
          <Chip className={SCAN_CHIP[summary.latestScanOutcome]}>
            Latest scan: {SCAN_OUTCOME_LABEL[summary.latestScanOutcome]}
          </Chip>
          {repository.archived ? (
            <Chip className="border-line-strong bg-sunken text-muted">Archived</Chip>
          ) : null}
          {summary.daysSinceActivity > 60 ? (
            <Chip className="border-caution/40 bg-caution-soft text-ink">
              No activity for {summary.daysSinceActivity} days
            </Chip>
          ) : null}
        </div>

        <p className="text-[12px] leading-relaxed text-muted">
          {ADOPTION_STAGE_DESCRIPTION[summary.stage]}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          <Field label="Group" hint="GitLab group path">
            <span className="font-mono text-[12px]">
              {groupChain.map((group) => group.name).join(" / ")}
            </span>
          </Field>
          <Field label="Owner" hint="Resolved from CODEOWNERS or group membership">
            {ownership?.teamName ? (
              <>
                {ownership.teamName}
                <span className="ml-1.5 text-[11px] text-faint">
                  via {ownership.source === "codeowners" ? "CODEOWNERS" : "group membership"}
                </span>
              </>
            ) : (
              <span className="text-faint">Unresolved — no CODEOWNERS entry, no group owner</span>
            )}
          </Field>
          <Field label="Default branch">
            <span className="font-mono text-[12px]">{repository.defaultBranch ?? "none"}</span>
          </Field>
          <Field label="Visibility">{repository.visibility}</Field>
          <Field label="Created">{formatDate(repository.createdAt)}</Field>
          <Field label="Last activity">
            {formatDate(repository.lastActivityAt)}
            <span className="ml-1.5 text-[11px] text-faint">
              {formatRelativeDays(summary.daysSinceActivity)}
            </span>
          </Field>
          <Field label="Contributors" hint="Distinct commit authors in the last 90 days">
            <span className="numeric">{formatInteger(repository.contributorCount)}</span>
          </Field>
          <Field label="Languages">
            {repository.languages.length === 0 ? (
              <span className="text-faint">Unknown</span>
            ) : (
              <span className="numeric text-[12px]">
                {repository.languages
                  .slice(0, 3)
                  .map((entry) => `${entry.language} ${entry.percentage}%`)
                  .join(" · ")}
              </span>
            )}
          </Field>
        </dl>

        {repository.topics.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1">
            {repository.topics.map((topic) => (
              <Chip key={topic} className="border-line bg-sunken text-muted">
                {topic}
              </Chip>
            ))}
          </div>
        ) : null}
      </section>

      <Divider />

      <section className="px-5 py-4">
        <h3 className="mb-1 text-[12px] font-semibold text-ink">
          Enablement evidence
          <span className="ml-1.5 font-normal text-faint">
            {formatInteger(summary.currentArtifactCount)} current
            {summary.removedArtifactCount > 0
              ? `, ${formatInteger(summary.removedArtifactCount)} removed`
              : ""}
          </span>
        </h3>
        <p className="mb-3 text-[11.5px] leading-relaxed text-faint">
          Artifacts matched against signature catalogue entries. &ldquo;First observed&rdquo; is
          the sweep that first found the file — for anything already present when scanning began,
          the real commit history reaches further back than that date.
        </p>

        {enablement.length === 0 ? (
          <p className="rounded-md border border-line bg-sunken px-3 py-4 text-center text-[12px] text-muted">
            No AI-tool artifact has been observed in this repository.
            {summary.latestScanOutcome !== "ok" ? (
              <>
                {" "}
                Note that the latest sweep did not read it in full, so absence here is not proof of
                absence.
              </>
            ) : null}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {enablement.map((entry) => (
              <ArtifactCard key={entry.signature.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>

      {contextual.length > 0 ? (
        <>
          <Divider />
          <section className="px-5 py-4">
            <h3 className="mb-1 text-[12px] font-semibold text-ink">Contextual signals</h3>
            <p className="mb-3 text-[11.5px] leading-relaxed text-faint">
              Present in this repository but deliberately excluded from the enablement rate — a
              model SDK means the team is building an AI feature, and a policy document means they
              have written one down. Neither means a coding tool has been configured.
            </p>
            <ul className="space-y-2.5">
              {contextual.map((entry) => (
                <ArtifactCard key={entry.signature.id} entry={entry} />
              ))}
            </ul>
          </section>
        </>
      ) : null}

      <Divider />

      <section className="px-5 py-4">
        <h3 className="mb-1 text-[12px] font-semibold text-ink">Scan history</h3>
        <p className="mb-3 text-[11.5px] leading-relaxed text-faint">
          Per-repository scan detail is retained for the {scanHistory.length} most recent sweeps.
          Older runs keep aggregate counts only.
        </p>
        {scanHistory.length === 0 ? (
          <p className="text-[12px] text-faint">
            This repository has not been targeted by a retained sweep.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line">
            {scanHistory.map(({ run, target }) => (
              <li key={run.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="numeric text-[12px] text-ink">{formatDate(run.startedAt)}</p>
                  <p className="truncate text-[11px] text-faint">
                    catalogue v{run.catalogVersion}
                    {run.status === "degraded" ? " · run degraded" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {target.failureReason ? (
                    <span className="text-[11px] text-faint">
                      {SCAN_FAILURE_REASON_LABEL[target.failureReason]}
                    </span>
                  ) : null}
                  <Chip className={SCAN_CHIP[target.outcome]}>
                    {SCAN_OUTCOME_LABEL[target.outcome]}
                  </Chip>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ArtifactCard({ entry }: { entry: ArtifactEvidence }) {
  const { state, signature, observations } = entry;

  return (
    <li
      className={cn(
        "rounded-md border px-3 py-2.5",
        state.present ? "border-line bg-surface" : "border-line bg-sunken",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ background: FAMILY_COLOR[signature.toolFamily] }}
            />
            {signature.name}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11.5px] text-muted" title={state.path}>
            {state.path}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Chip className={CONFIDENCE_CHIP[signature.confidence]}>
            {CONFIDENCE_LABEL[signature.confidence]}
          </Chip>
          {!state.present ? (
            <Chip className="border-critical/40 bg-critical-soft text-ink">
              Removed {formatDate(state.removedAt)}
            </Chip>
          ) : null}
        </div>
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px]">
        <div className="flex justify-between gap-2">
          <dt className="text-faint">Tool family</dt>
          <dd className="text-ink">{TOOL_FAMILY_LABEL[signature.toolFamily]}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-faint">Category</dt>
          <dd className="text-ink">{EVIDENCE_CATEGORY_LABEL[signature.evidenceCategory]}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-faint">First observed</dt>
          <dd className="numeric text-ink">{formatDate(state.firstSeenAt)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-faint">Last commit</dt>
          <dd className="numeric text-ink">{formatDate(state.latestCommitDate)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-faint">Revisions</dt>
          <dd className="numeric text-ink">{formatInteger(state.revisionCount)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-faint">Size</dt>
          <dd className="numeric text-ink">{formatBytes(state.sizeBytes)}</dd>
        </div>
      </dl>

      <details className="mt-2.5 border-t border-line pt-2">
        <summary className="cursor-pointer list-none text-[11.5px] font-medium text-accent hover:text-accent-hover">
          Observation log · {observations.length}{" "}
          {plural(observations.length, "entry", "entries")} · detection method
        </summary>

        <div className="mt-2 space-y-2">
          <p className="text-[11.5px] leading-relaxed text-muted">
            <span className="font-medium text-ink">
              {DETECTION_METHOD_LABEL[signature.detection]}
            </span>{" "}
            on <code className="font-mono text-[11px]">{signature.pattern}</code>
            {signature.matchDetail ? (
              <>
                {" "}
                matching <code className="font-mono text-[11px]">{signature.matchDetail}</code>
              </>
            ) : null}
            . Source: <code className="font-mono text-[11px]">{signature.gitlabSource}</code>
          </p>

          <p className="rounded border border-caution/40 bg-caution-soft px-2 py-1.5 text-[11.5px] leading-relaxed text-ink">
            <span className="font-medium">Caveat.</span> {signature.caveat}
          </p>

          <ol className="space-y-1">
            {observations.map((obs) => (
              <li key={obs.id} className="flex items-baseline gap-2 text-[11.5px]">
                <span
                  className={cn(
                    "w-16 shrink-0 font-medium",
                    obs.change === "added"
                      ? "text-positive"
                      : obs.change === "removed"
                        ? "text-critical"
                        : "text-muted",
                  )}
                >
                  {obs.change}
                </span>
                <span className="numeric shrink-0 text-muted">{formatDate(obs.observedAt)}</span>
                <span className="truncate font-mono text-[11px] text-faint">
                  {obs.commitSha} · commit dated {formatDate(obs.commitDate)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </details>
    </li>
  );
}
