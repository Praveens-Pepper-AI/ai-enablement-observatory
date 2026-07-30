import { addDays, isBefore } from "../dates";
import { hashString, hexToken, makeRng, type Rng } from "../rng";
import { SIGNATURE_BY_ID } from "../signatures";
import type { ArtifactObservation, Repository, ToolFamily } from "../types";
import type { RepoProfile } from "./estate";

/**
 * Turns each repository into an adoption *script* — when (if ever) an AI-tool
 * artifact first appeared, which families followed, how the files were revised,
 * and whether they were later deleted — then flattens those scripts into the
 * append-only observation log.
 *
 * The shape of the curve matters. Real enterprise adoption is not linear: an
 * early licensed-tool plateau, then a steep middle as word of mouth spreads,
 * then a slowdown as the remaining estate turns out to be archived, empty, or
 * owned by nobody.
 */

/** Fraction of eligible repositories configured by week `w` of the window. */
function adoptionPressure(week: number): number {
  return 0.05 + 0.52 / (1 + Math.exp(-(week - 33) / 11));
}

/** Weeks before the observation window in which pre-existing adoption happened. */
const PRE_WINDOW_WEEKS = 24;

interface FamilyWeightContext {
  stack: RepoProfile["stack"];
  organizationPath: string;
  /** Week of first adoption; later cohorts pick different tools. */
  week: number;
}

/**
 * Which tool a team reaches for depends on when they started and what they build.
 * Copilot arrived first through a central licence; the agentic CLIs spread later
 * and unevenly, concentrated where the work is exploratory.
 */
function familyWeights(ctx: FamilyWeightContext): Array<readonly [ToolFamily, number]> {
  const lateness = Math.max(0, Math.min(1, (ctx.week + PRE_WINDOW_WEEKS) / (52 + PRE_WINDOW_WEEKS)));

  let copilot = 46 - 22 * lateness;
  let claude = 8 + 34 * lateness;
  const codex = 4 + 20 * lateness;
  let cursor = 9 + 9 * lateness;
  let gemini = 3 + 5 * lateness;
  let mcp = 2 + 16 * lateness;
  let other = 3;

  switch (ctx.stack) {
    case "backend_python":
    case "data":
      claude *= 1.35;
      mcp *= 1.2;
      break;
    case "web":
    case "mobile":
      cursor *= 1.9;
      copilot *= 1.1;
      break;
    case "infra":
      mcp *= 1.8;
      claude *= 1.2;
      break;
    case "legacy":
      copilot *= 1.5;
      claude *= 0.5;
      cursor *= 0.3;
      mcp *= 0.3;
      break;
    default:
      break;
  }

  if (ctx.organizationPath === "platform-engineering") {
    mcp *= 1.7;
    claude *= 1.25;
  }
  if (ctx.organizationPath === "data-analytics") {
    claude *= 1.2;
    gemini *= 1.6;
  }
  if (ctx.organizationPath === "risk-compliance-eng" || ctx.organizationPath === "core-banking") {
    // Regulated groups stay on the centrally licensed tool for longer.
    copilot *= 1.6;
    cursor *= 0.4;
    other *= 0.4;
  }

  return [
    ["copilot", copilot],
    ["claude_code", claude],
    ["codex", codex],
    ["cursor", cursor],
    ["gemini", gemini],
    ["mcp_internal", mcp],
    ["other_assistant", other],
  ];
}

/** The signature a family leads with, then the ones a maturing team adds. */
const FAMILY_LADDER: Record<ToolFamily, readonly string[]> = {
  claude_code: [
    "sig.claude_code.claude_md",
    "sig.claude_code.settings",
    "sig.claude_code.commands",
    "sig.claude_code.cli_dependency",
    "sig.claude_code.hooks",
    "sig.claude_code.agents",
  ],
  codex: ["sig.codex.agents_md", "sig.codex.config", "sig.codex.nested_agents"],
  copilot: [
    "sig.copilot.instructions",
    "sig.copilot.vscode_settings",
    "sig.copilot.prompt_files",
  ],
  cursor: ["sig.cursor.rules_legacy", "sig.cursor.rules_dir", "sig.cursor.ignore"],
  gemini: ["sig.gemini.gemini_md", "sig.gemini.settings"],
  mcp_internal: [
    "sig.mcp.root_config",
    "sig.internal.ci_job",
    "sig.mcp.internal_server",
    "sig.mcp.vscode_config",
  ],
  other_assistant: ["sig.other.aider", "sig.other.windsurf"],
  unattributed: [],
};

/**
 * Weak, cheap signals that a tool is around even though nobody committed its
 * configuration. These stand alone: a repository can carry only a heuristic
 * match, which is exactly the case the confidence filter exists to isolate.
 */
const HEURISTIC_SIGNATURES: ReadonlyArray<readonly [string, number]> = [
  ["sig.heuristic.gitignore_agent_paths", 62],
  ["sig.heuristic.contributing_mention", 38],
];

/** Concrete file paths for glob signatures, so evidence links look real. */
const GLOB_PATHS: Record<string, readonly string[]> = {
  "sig.claude_code.commands": [
    ".claude/commands/review.md",
    ".claude/commands/release-notes.md",
    ".claude/commands/migrate.md",
    ".claude/commands/triage.md",
    ".claude/commands/write-tests.md",
  ],
  "sig.claude_code.agents": [
    ".claude/agents/test-writer.md",
    ".claude/agents/schema-reviewer.md",
    ".claude/agents/incident-summariser.md",
  ],
  "sig.codex.nested_agents": [
    "packages/core/AGENTS.md",
    "services/api/AGENTS.md",
    "libs/shared/AGENTS.md",
  ],
  "sig.copilot.prompt_files": [
    ".github/prompts/pr-review.prompt.md",
    ".github/prompts/changelog.prompt.md",
  ],
  "sig.cursor.rules_dir": [
    ".cursor/rules/typescript.mdc",
    ".cursor/rules/testing.mdc",
    ".cursor/rules/api-conventions.mdc",
  ],
  "sig.governance.ai_policy": ["docs/ai-usage-policy.md"],
};

const MANIFEST_BY_STACK: Record<RepoProfile["stack"], string> = {
  web: "package.json",
  backend_jvm: "build.gradle.kts",
  backend_python: "pyproject.toml",
  backend_go: "go.mod",
  data: "requirements.txt",
  mobile: "package.json",
  infra: "go.mod",
  legacy: "pom.xml",
  mixed: "requirements.txt",
};

export interface EvidenceOptions {
  seed: number;
  runDates: string[];
  today: string;
}

export interface EvidenceResult {
  observations: ArtifactObservation[];
}

export function generateEvidence(
  repositories: Repository[],
  profiles: Map<string, RepoProfile>,
  organizationPathById: Map<string, string>,
  options: EvidenceOptions,
): EvidenceResult {
  const observations: ArtifactObservation[] = [];
  const lastWeek = options.runDates.length - 1;

  for (const repo of repositories) {
    const profile = profiles.get(repo.id);
    if (!profile) continue;

    const rng = makeRng(hashString(repo.id) ^ options.seed);
    const orgPath = organizationPathById.get(repo.organizationId) ?? "";

    emitEnablementEvidence({
      repo,
      profile,
      rng,
      orgPath,
      runDates: options.runDates,
      lastWeek,
      observations,
    });

    emitHeuristicEvidence({ repo, profile, rng, runDates: options.runDates, lastWeek, observations });
    emitAncillaryEvidence({ repo, profile, rng, runDates: options.runDates, lastWeek, observations });
  }

  observations.sort((a, b) =>
    a.observedAt === b.observedAt ? a.id.localeCompare(b.id) : a.observedAt.localeCompare(b.observedAt),
  );
  return { observations };
}

// ---------------------------------------------------------------------------

interface EmitArgs {
  repo: Repository;
  profile: RepoProfile;
  rng: Rng;
  orgPath: string;
  runDates: string[];
  lastWeek: number;
  observations: ArtifactObservation[];
}

function emitEnablementEvidence(args: EmitArgs): void {
  const { repo, profile, rng, orgPath, runDates, lastWeek, observations } = args;
  if (profile.score <= 0) return;

  // Resistance is the pressure level this repository needs before it adopts.
  const resistance = rng.next() / profile.score;

  // Search from before the window so we also capture repositories that were
  // already configured on the day the scanner first ran.
  let adoptionWeek: number | null = null;
  for (let week = -PRE_WINDOW_WEEKS; week <= lastWeek; week += 1) {
    if (adoptionPressure(week) >= resistance) {
      adoptionWeek = week;
      break;
    }
  }
  if (adoptionWeek === null) return;

  // A repository cannot carry an artifact before it existed.
  const firstObservableWeek = Math.max(0, adoptionWeek);
  const firstRunDate = runDates[firstObservableWeek];
  if (!firstRunDate) return;
  if (isBefore(firstRunDate, repo.createdAt)) return;

  const primaryFamily = rng.weighted(familyWeights({ stack: profile.stack, organizationPath: orgPath, week: adoptionWeek }));
  const families: ToolFamily[] = [primaryFamily];

  // Deeper teams frequently run more than one tool at once.
  if (profile.depth >= 3 && rng.bool(0.62)) {
    const second = rng.weighted(
      familyWeights({ stack: profile.stack, organizationPath: orgPath, week: adoptionWeek + 8 }).filter(
        ([family]) => family !== primaryFamily,
      ),
    );
    families.push(second);
  }
  if (profile.depth === 4 && rng.bool(0.35)) {
    const third = rng.weighted(
      familyWeights({ stack: profile.stack, organizationPath: orgPath, week: adoptionWeek + 16 }).filter(
        ([family]) => !families.includes(family),
      ),
    );
    families.push(third);
  }

  // Whole-repository lapse: the team tried it, then deleted everything.
  const lapses = rng.bool(0.055);
  const lapseCandidate = lapses ? firstObservableWeek + rng.int(4, 30) : null;
  const lapseWeek = lapseCandidate !== null && lapseCandidate <= lastWeek ? lapseCandidate : null;

  families.forEach((family, familyIndex) => {
    const ladder = FAMILY_LADDER[family];
    const artifactCount = Math.min(
      ladder.length,
      Math.max(1, profile.depth - familyIndex + (rng.bool(0.3) ? 1 : 0)),
    );
    const familyStartWeek = firstObservableWeek + (familyIndex === 0 ? 0 : rng.int(2, 18));
    if (familyStartWeek > lastWeek) return;

    for (let i = 0; i < artifactCount; i += 1) {
      const signatureId = ladder[i];
      if (!signatureId) continue;
      const addWeek = familyStartWeek + (i === 0 ? 0 : rng.int(1, 14));
      // A rung the team would only have reached after the window simply has not
      // happened yet, so it produces no observation at all.
      if (addWeek > lastWeek) continue;
      emitArtifactLifecycle({
        repo,
        profile,
        rng,
        signatureId,
        addWeek,
        adoptionWeekIsPreWindow: adoptionWeek < 0 && familyIndex === 0 && i === 0,
        runDates,
        lastWeek,
        observations,
        forcedRemovalWeek: lapseWeek,
      });
    }
  });
}

/**
 * Weak traces, emitted independently of the adoption script. A repository can
 * carry one of these and nothing else — that is the whole point of tracking
 * confidence, and it is the population an executive should be most careful with.
 */
function emitHeuristicEvidence(args: Omit<EmitArgs, "orgPath">): void {
  const { repo, profile, rng, runDates, lastWeek, observations } = args;
  if (repo.emptyRepo || repo.archived) return;

  const chance = 0.03 + Math.min(0.16, profile.score * 0.14);
  if (!rng.bool(chance)) return;

  emitArtifactLifecycle({
    repo,
    profile,
    rng,
    signatureId: rng.weighted(HEURISTIC_SIGNATURES),
    addWeek: rng.int(0, lastWeek),
    adoptionWeekIsPreWindow: rng.bool(0.35),
    runDates,
    lastWeek,
    observations,
    forcedRemovalWeek: null,
  });
}

/**
 * Signals that say something about the estate but are deliberately excluded from
 * the headline enablement rate: model SDKs used to *build* a product, and local
 * AI policy documents.
 */
function emitAncillaryEvidence(args: Omit<EmitArgs, "orgPath">): void {
  const { repo, profile, rng, runDates, lastWeek, observations } = args;
  if (repo.emptyRepo) return;

  const sdkChance =
    profile.stack === "backend_python" || profile.stack === "data"
      ? 0.34
      : profile.stack === "web" || profile.stack === "backend_go"
        ? 0.12
        : 0.04;

  if (rng.bool(sdkChance)) {
    emitArtifactLifecycle({
      repo,
      profile,
      rng,
      signatureId: "sig.internal.sdk_dependency",
      addWeek: rng.int(0, lastWeek),
      adoptionWeekIsPreWindow: rng.bool(0.5),
      runDates,
      lastWeek,
      observations,
      forcedRemovalWeek: null,
      pathOverride: MANIFEST_BY_STACK[profile.stack],
    });
  }

  if (rng.bool(0.07)) {
    emitArtifactLifecycle({
      repo,
      profile,
      rng,
      signatureId: "sig.governance.ai_policy",
      addWeek: rng.int(Math.floor(lastWeek / 3), lastWeek),
      adoptionWeekIsPreWindow: false,
      runDates,
      lastWeek,
      observations,
      forcedRemovalWeek: null,
    });
  }
}

interface LifecycleArgs {
  repo: Repository;
  profile: RepoProfile;
  rng: Rng;
  signatureId: string;
  addWeek: number;
  /** True when the file predates our first scan — commit date is much older. */
  adoptionWeekIsPreWindow: boolean;
  runDates: string[];
  lastWeek: number;
  observations: ArtifactObservation[];
  forcedRemovalWeek: number | null;
  pathOverride?: string;
}

function emitArtifactLifecycle(args: LifecycleArgs): void {
  const {
    repo,
    profile,
    rng,
    signatureId,
    addWeek,
    runDates,
    lastWeek,
    observations,
    forcedRemovalWeek,
  } = args;

  const signature = SIGNATURE_BY_ID.get(signatureId);
  if (!signature) return;

  const addDate = runDates[addWeek];
  if (!addDate || isBefore(addDate, repo.createdAt)) return;

  const path =
    args.pathOverride ??
    (GLOB_PATHS[signatureId] ? rng.pick(GLOB_PATHS[signatureId]!) : signature.pattern);

  let sizeBytes = Math.round(rng.normal(2400, 1800, 180, 22000));
  let sequence = 0;

  const push = (
    week: number,
    change: ArtifactObservation["change"],
    commitLagDays: number,
  ): void => {
    const observedAt = runDates[week];
    if (!observedAt) return;
    sequence += 1;
    observations.push({
      id: `obs.${repo.id}.${signatureId}.${sequence}`,
      repositoryId: repo.id,
      signatureId,
      scanRunId: `scan.${week}`,
      observedAt,
      change,
      path,
      commitSha: hexToken(rng, 8),
      commitDate: addDays(observedAt, -commitLagDays),
      sizeBytes: change === "removed" ? null : sizeBytes,
    });
  };

  // Files present at the first scan were committed long before we looked.
  const initialLag = args.adoptionWeekIsPreWindow ? rng.int(35, 520) : rng.int(0, 6);
  push(addWeek, "added", initialLag);

  const naturalRemoval = rng.bool(0.06) ? addWeek + rng.int(3, 34) : null;
  const removalCandidate =
    forcedRemovalWeek !== null && forcedRemovalWeek > addWeek ? forcedRemovalWeek : naturalRemoval;
  const removalWeek =
    removalCandidate !== null && removalCandidate <= lastWeek ? removalCandidate : null;

  const endWeek = removalWeek ?? lastWeek;

  // Revisions. An instruction file in an active repository gets edited; one in a
  // quiet repository does not. This is what separates "active" from "experimenting".
  const revisionRate = Math.min(
    0.95,
    (0.35 + profile.depth / 5) * (repo.archived ? 0.1 : 1) * rng.float(0.5, 1.5),
  );
  const revisionOpportunities = Math.max(0, endWeek - addWeek - 1);
  let week = addWeek + rng.int(2, 7);
  let revisions = 0;
  while (week < endWeek && revisions < 8 && revisionOpportunities > 0) {
    if (rng.next() < revisionRate * 0.55) {
      sizeBytes = Math.max(180, Math.round(sizeBytes * rng.float(0.85, 1.9)));
      push(week, "updated", rng.int(0, 6));
      revisions += 1;
    }
    week += rng.int(2, 9);
  }

  if (removalWeek !== null && removalWeek > addWeek) {
    push(removalWeek, "removed", rng.int(0, 6));
  }
}
