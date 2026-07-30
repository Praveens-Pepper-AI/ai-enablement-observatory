import type { Metadata } from "next";

import { MeasurementScopeNote } from "@/components/data/notices";
import {
  Card,
  CardHeader,
  Chip,
  PageHeading,
  TableScroller,
} from "@/components/ui/primitives";
import { InfoHint } from "@/components/ui/tooltip";
import { loadPageView, type PageSearchParams } from "@/lib/page-data";
import { computeSignatureUsage } from "@/lib/metrics";
import { NON_ENABLEMENT_SIGNATURE_IDS } from "@/lib/signatures";
import {
  ADOPTION_STAGES,
  ADOPTION_STAGE_DESCRIPTION,
  ADOPTION_STAGE_LABEL,
  CONFIDENCE_LABEL,
  CONFIDENCE_LEVELS,
  DETECTION_METHOD_LABEL,
  EVIDENCE_CATEGORY_LABEL,
  TOOL_FAMILIES,
  TOOL_FAMILY_LABEL,
  TOOL_FAMILY_NOTE,
  type ToolFamily,
} from "@/lib/types";
import { CONFIDENCE_CHIP, FAMILY_COLOR, STAGE_CHIP, formatInteger, plural } from "@/lib/ui";

export const metadata: Metadata = { title: "Signature catalogue & method" };

const CONFIDENCE_MEANING: Record<(typeof CONFIDENCE_LEVELS)[number], string> = {
  high:
    "A file that exists for no reason other than an AI tool. Its presence is not open to a second interpretation.",
  medium:
    "A shared file containing an AI-specific key, or a dependency named in a manifest. Real, but the file would exist anyway.",
  low: "A heuristic. Suggestive, frequently inherited from a template, and never sufficient on its own.",
};

export default async function CatalogPage({ searchParams }: { searchParams: PageSearchParams }) {
  const { dataset, view } = await loadPageView(searchParams);
  const usage = computeSignatureUsage(view);

  const byFamily = new Map<ToolFamily, typeof dataset.signatures>();
  for (const signature of dataset.signatures) {
    const list = byFamily.get(signature.toolFamily);
    if (list) list.push(signature);
    else byFamily.set(signature.toolFamily, [signature]);
  }

  const catalogVersions = [...new Set(dataset.scanRuns.map((run) => run.catalogVersion))];

  return (
    <div className="space-y-5">
      <PageHeading
        eyebrow="Signature catalogue & methodology"
        title="What we detect, and what it means"
        lede={
          <>
            Every figure in this product comes from matching repository contents against the
            catalogue below, using GitLab REST API v4 calls a read-only group token can make. This
            page exists so that any number on the other three pages can be traced to a file path, a
            detection method and a stated limitation.
          </>
        }
      >
        <p className="numeric text-[12.5px] text-muted">
          {formatInteger(dataset.signatures.length)} signatures · catalogue v{dataset.catalogVersion}
        </p>
      </PageHeading>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="How the scan works"
            description="Three API calls per repository, run weekly across the estate."
          />
          <div className="space-y-3 px-5 py-4 text-[12.5px] leading-relaxed text-muted">
            <Step
              n={1}
              title="Enumerate the estate"
              api="GET /groups · GET /projects"
            >
              Walk every group and subgroup, then list projects with their{" "}
              <code className="font-mono text-[11.5px]">default_branch</code>,{" "}
              <code className="font-mono text-[11.5px]">archived</code>,{" "}
              <code className="font-mono text-[11.5px]">last_activity_at</code> and{" "}
              <code className="font-mono text-[11.5px]">empty_repo</code> flags. Repositories with
              no default branch or no commits are recorded and skipped.
            </Step>
            <Step
              n={2}
              title="Walk the file tree"
              api="GET /projects/:id/repository/tree?recursive=true"
            >
              One recursive tree listing per repository resolves every path-based signature. When
              the listing is truncated by the API&rsquo;s pagination limit the outcome is recorded
              as <em>partial</em>, never as <em>no evidence</em>.
            </Step>
            <Step
              n={3}
              title="Read the files that need reading"
              api="GET /projects/:id/repository/files/:path/raw · GET /repository/commits"
            >
              Only for signatures that match on file contents — a Copilot key inside{" "}
              <code className="font-mono text-[11.5px]">.vscode/settings.json</code>, a hooks block
              inside Claude Code settings. The commits endpoint supplies each artifact&rsquo;s real
              commit date, which is how we distinguish &ldquo;first observed by our scanner&rdquo;
              from &ldquo;when the team actually added it&rdquo;.
            </Step>
          </div>
        </Card>

        <Card>
          <CardHeader title="What this cannot see" description="The honest limits of the method." />
          <ul className="space-y-2.5 px-5 py-4 text-[12.5px] leading-relaxed text-muted">
            <Limit>
              <strong className="text-ink">Uncommitted configuration.</strong> Most AI-tool settings
              live in a developer&rsquo;s home directory. A team can use a tool every day and leave
              nothing in the repository.
            </Limit>
            <Limit>
              <strong className="text-ink">Usage of any kind.</strong> We observe files, never
              sessions, prompts, completions or accepted suggestions. A repository with twelve
              custom commands may not have run one.
            </Limit>
            <Limit>
              <strong className="text-ink">Who did anything.</strong> Nothing here is attributed to
              an individual, and the data model has no place to put that even if it were available.
            </Limit>
            <Limit>
              <strong className="text-ink">Output or productivity effects.</strong> No claim in this
              product connects enablement to delivery speed, defect rates or any other outcome.
            </Limit>
            <Limit>
              <strong className="text-ink">Repositories we cannot read.</strong> Tokens without{" "}
              <code className="font-mono text-[11.5px]">read_repository</code> produce a permanent
              blind spot. Those repositories are reported as unknown and excluded from the
              &ldquo;among scanned&rdquo; rate.
            </Limit>
            <Limit>
              <strong className="text-ink">Catalogue drift.</strong> Older sweeps ran smaller
              catalogues, so part of any rise reflects better detection rather than more adoption.
              Versions in use across the window: {catalogVersions.join(", ")}.
            </Limit>
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Adoption stages"
            description="Derived from artifact count, tool-family breadth and revision history. Nothing else feeds it."
          />
          <ul className="divide-y divide-line">
            {ADOPTION_STAGES.map((stage) => (
              <li key={stage} className="flex gap-3 px-5 py-3">
                <Chip className={`${STAGE_CHIP[stage]} h-fit shrink-0`}>
                  {ADOPTION_STAGE_LABEL[stage]}
                </Chip>
                <p className="text-[12px] leading-relaxed text-muted">
                  {ADOPTION_STAGE_DESCRIPTION[stage]}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader
            title="Confidence levels"
            description="How much a match actually tells you. Filter to high confidence to see only unambiguous evidence."
          />
          <ul className="divide-y divide-line">
            {CONFIDENCE_LEVELS.map((level) => (
              <li key={level} className="flex gap-3 px-5 py-3">
                <Chip className={`${CONFIDENCE_CHIP[level]} h-fit shrink-0`}>
                  {CONFIDENCE_LABEL[level]}
                </Chip>
                <p className="text-[12px] leading-relaxed text-muted">
                  {CONFIDENCE_MEANING[level]}
                </p>
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-5 py-3">
            <p className="text-[11.5px] leading-relaxed text-faint">
              Two catalogue entries — the model-SDK dependency and the local AI policy document —
              are marked <strong className="text-muted">contextual</strong> and never counted toward
              the enablement rate. One measures AI inside the product, the other measures
              paperwork. Both are filterable; neither can inflate the headline.
            </p>
          </div>
        </Card>
      </div>

      {TOOL_FAMILIES.filter((family) => (byFamily.get(family)?.length ?? 0) > 0).map((family) => {
        const signatures = byFamily.get(family) ?? [];
        return (
          <Card key={family}>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full"
                    style={{ background: FAMILY_COLOR[family] }}
                  />
                  {TOOL_FAMILY_LABEL[family]}
                  <span className="font-normal text-faint">
                    {signatures.length} {plural(signatures.length, "signature")}
                  </span>
                </span>
              }
              description={TOOL_FAMILY_NOTE[family]}
            />
            <TableScroller>
              <table className="w-full min-w-[980px] border-collapse text-left text-[12.5px]">
                <caption className="sr-only">
                  Detection signatures for {TOOL_FAMILY_LABEL[family]}
                </caption>
                <thead>
                  <tr className="border-b border-line bg-sunken text-[11px] uppercase tracking-[0.05em] text-muted">
                    <th scope="col" className="px-5 py-2 font-medium">Artifact</th>
                    <th scope="col" className="px-3 py-2 font-medium">Pattern</th>
                    <th scope="col" className="px-3 py-2 font-medium">Method</th>
                    <th scope="col" className="px-3 py-2 font-medium">Category</th>
                    <th scope="col" className="px-3 py-2 font-medium">Confidence</th>
                    <th scope="col" className="px-3 py-2 font-medium">Added</th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      <span className="flex items-center gap-1">
                        In scope
                        <InfoHint label="About in-scope counts">
                          Repositories in the current filter where this signature matches now, and
                          where it used to match. Changing the filters above changes these numbers.
                        </InfoHint>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {signatures.map((signature) => {
                    const stats = usage.get(signature.id);
                    const contextual = NON_ENABLEMENT_SIGNATURE_IDS.has(signature.id);
                    return (
                      <tr key={signature.id} className="border-b border-line align-top last:border-b-0">
                        <td className="max-w-[260px] px-5 py-3">
                          <p className="font-medium text-ink">
                            {signature.name}
                            {contextual ? (
                              <Chip className="ml-2 border-line-strong bg-sunken text-muted">
                                contextual
                              </Chip>
                            ) : null}
                          </p>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                            {signature.rationale}
                          </p>
                          <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
                            <span className="font-medium text-muted">Caveat.</span>{" "}
                            {signature.caveat}
                          </p>
                          <p className="mt-1.5 font-mono text-[11px] text-faint">
                            {signature.gitlabSource}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <code className="font-mono text-[11.5px] text-ink">
                            {signature.pattern}
                          </code>
                          {signature.matchDetail ? (
                            <p className="mt-1 font-mono text-[11px] text-faint">
                              {signature.matchDetail}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 text-muted">
                          {DETECTION_METHOD_LABEL[signature.detection]}
                        </td>
                        <td className="px-3 py-3 text-muted">
                          {EVIDENCE_CATEGORY_LABEL[signature.evidenceCategory]}
                        </td>
                        <td className="px-3 py-3">
                          <Chip className={CONFIDENCE_CHIP[signature.confidence]}>
                            {CONFIDENCE_LABEL[signature.confidence]}
                          </Chip>
                        </td>
                        <td className="numeric px-3 py-3 text-muted">v{signature.addedIn}</td>
                        <td className="numeric px-3 py-3">
                          <span className="text-ink">{formatInteger(stats?.current ?? 0)}</span>
                          {stats && stats.removed > 0 ? (
                            <span className="ml-1.5 text-[11px] text-critical">
                              −{formatInteger(stats.removed)}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroller>
          </Card>
        );
      })}

      <MeasurementScopeNote />
    </div>
  );
}

function Step({
  n,
  title,
  api,
  children,
}: {
  n: number;
  title: string;
  api: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span
        aria-hidden="true"
        className="numeric mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-line bg-sunken text-[11px] font-semibold text-muted"
      >
        {n}
      </span>
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-ink">{title}</p>
        <p className="mb-1 mt-0.5 break-all font-mono text-[11px] text-faint">{api}</p>
        <p>{children}</p>
      </div>
    </div>
  );
}

function Limit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-line-strong" />
      <span>{children}</span>
    </li>
  );
}
