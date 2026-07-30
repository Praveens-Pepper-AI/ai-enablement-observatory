/**
 * Domain types for the AI Enablement Observatory.
 *
 * Every field is annotated with its provenance:
 *   [GitLab]  — returned directly by a documented GitLab REST API v4 endpoint
 *   [derived] — computed by this application from one or more [GitLab] fields
 *
 * Nothing in this model describes a *person's* use of an AI tool. The unit of
 * observation is a file in a repository at a point in time.
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

/**
 * Families of AI coding tools we can detect from repository contents alone.
 * `internal_platform` covers an enterprise's own wrappers and MCP servers.
 */
export const TOOL_FAMILIES = [
  "claude_code",
  "codex",
  "copilot",
  "cursor",
  "gemini",
  "mcp_internal",
  "other_assistant",
  "unattributed",
] as const;
export type ToolFamily = (typeof TOOL_FAMILIES)[number];

export const TOOL_FAMILY_LABEL: Record<ToolFamily, string> = {
  claude_code: "Claude Code",
  codex: "Codex / AGENTS.md",
  copilot: "GitHub Copilot",
  cursor: "Cursor",
  gemini: "Gemini",
  mcp_internal: "MCP / internal platform",
  other_assistant: "Other assistants",
  unattributed: "Unattributed",
};

export const TOOL_FAMILY_NOTE: Partial<Record<ToolFamily, string>> = {
  codex: "AGENTS.md is a cross-vendor convention. Several tools read it; the file itself names no vendor.",
  mcp_internal:
    "MCP configuration is vendor-neutral by design. It shows an integrated setup without identifying the client.",
  unattributed:
    "Weak traces — an ignored agent path, a mention in contribution guidance — that indicate tooling is present without identifying which. Always low confidence.",
};

/** What kind of artifact the signature matches. Drives the evidence filter. */
export const EVIDENCE_CATEGORIES = [
  "agent_instructions",
  "agent_config",
  "mcp_config",
  "ide_config",
  "ci_integration",
  "dependency_manifest",
  "custom_commands",
  "governance",
] as const;
export type EvidenceCategory = (typeof EVIDENCE_CATEGORIES)[number];

export const EVIDENCE_CATEGORY_LABEL: Record<EvidenceCategory, string> = {
  agent_instructions: "Agent instructions",
  agent_config: "Agent configuration",
  mcp_config: "MCP configuration",
  ide_config: "IDE configuration",
  ci_integration: "CI integration",
  dependency_manifest: "Dependency manifest",
  custom_commands: "Custom commands & rules",
  governance: "Governance & policy",
};

/**
 * How much the artifact's presence actually tells us.
 *  high   — a file that exists for no reason other than an AI tool
 *  medium — a shared file containing an AI-specific key or dependency
 *  low    — a heuristic match that a human should confirm
 */
export const CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

/**
 * Repository-level enablement stage. Derived purely from artifact evidence and
 * its history — never from commit authorship, review data, or output volume.
 */
export const ADOPTION_STAGES = [
  "none",
  "experimenting",
  "active",
  "embedded",
  "lapsed",
] as const;
export type AdoptionStage = (typeof ADOPTION_STAGES)[number];

export const ADOPTION_STAGE_LABEL: Record<AdoptionStage, string> = {
  none: "No evidence",
  experimenting: "Experimenting",
  active: "Active",
  embedded: "Embedded",
  lapsed: "Lapsed",
};

export const ADOPTION_STAGE_DESCRIPTION: Record<AdoptionStage, string> = {
  none: "No AI-tool artifact has ever been observed in this repository.",
  experimenting:
    "A single AI-tool artifact is present and has not been revised since it was added.",
  active:
    "At least one high-confidence artifact is present and has been revised at least once.",
  embedded:
    "Artifacts from two or more tool families, or configuration plus custom commands or CI wiring, all still present and revised.",
  lapsed:
    "Artifacts were observed in the past but every one of them has since been removed.",
};

/** Detection method recorded per signature, for the methodology page. */
export const DETECTION_METHODS = [
  "path_exact",
  "path_glob",
  "file_key",
  "dependency_name",
  "ci_job_reference",
] as const;
export type DetectionMethod = (typeof DETECTION_METHODS)[number];

export const DETECTION_METHOD_LABEL: Record<DetectionMethod, string> = {
  path_exact: "Exact path match",
  path_glob: "Path glob match",
  file_key: "Key present in a shared file",
  dependency_name: "Dependency named in a manifest",
  ci_job_reference: "Reference inside CI configuration",
};

/** Outcome of attempting to scan one repository during one scan run. */
export const SCAN_OUTCOMES = ["ok", "partial", "failed", "skipped"] as const;
export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];

export const SCAN_OUTCOME_LABEL: Record<ScanOutcome, string> = {
  ok: "Scanned",
  partial: "Partial",
  failed: "Failed",
  skipped: "Skipped",
};

/** Why a repository was not fully scanned. Mirrors real GitLab failure modes. */
export const SCAN_FAILURE_REASONS = [
  "permission_denied",
  "empty_repository",
  "no_default_branch",
  "tree_truncated",
  "rate_limited",
  "timeout",
  "repository_too_large",
] as const;
export type ScanFailureReason = (typeof SCAN_FAILURE_REASONS)[number];

export const SCAN_FAILURE_REASON_LABEL: Record<ScanFailureReason, string> = {
  permission_denied: "Permission denied (token lacks read_repository)",
  empty_repository: "Empty repository",
  no_default_branch: "No default branch",
  tree_truncated: "File tree truncated by API pagination limit",
  rate_limited: "Rate limited by GitLab API",
  timeout: "Request timed out",
  repository_too_large: "Repository above size budget for full tree walk",
};

/** Append-only change kinds in the artifact observation log. */
export const OBSERVATION_CHANGES = ["added", "updated", "removed", "unchanged"] as const;
export type ObservationChange = (typeof OBSERVATION_CHANGES)[number];

export type RepoVisibility = "private" | "internal" | "public";

// ---------------------------------------------------------------------------
// Signature catalog
// ---------------------------------------------------------------------------

export interface Signature {
  /** Stable catalog id, e.g. `sig.claude_code.claude_md`. */
  id: string;
  /** Human name of the artifact. */
  name: string;
  toolFamily: ToolFamily;
  evidenceCategory: EvidenceCategory;
  confidence: Confidence;
  detection: DetectionMethod;
  /** The path or pattern searched for. */
  pattern: string;
  /** For `file_key` / `dependency_name` / `ci_job_reference`, what we look for inside. */
  matchDetail?: string;
  /** Which GitLab REST endpoint surfaces this. Rendered on the methodology page. */
  gitlabSource: string;
  /** Why this artifact implies enablement, and what it does *not* imply. */
  rationale: string;
  /** Known ways this signature can mislead. Shown verbatim in the catalog. */
  caveat: string;
  /** Catalog version in which this signature was introduced. */
  addedIn: string;
}

// ---------------------------------------------------------------------------
// Org / group hierarchy
// ---------------------------------------------------------------------------

export interface Organization {
  id: string;
  /** GitLab top-level group name. [GitLab] GET /groups */
  name: string;
  /** [GitLab] `full_path` of the top-level group. */
  path: string;
  /** Business division label maintained outside GitLab. [derived] */
  division: string;
}

export interface Group {
  id: string;
  organizationId: string;
  /** null for a top-level group. [GitLab] `parent_id` */
  parentId: string | null;
  name: string;
  /** [GitLab] `full_path`, e.g. `retail-platform/checkout/services` */
  fullPath: string;
  /** 0 for top-level, 1 for subgroup, 2 for sub-subgroup. [derived] */
  depth: number;
}

// ---------------------------------------------------------------------------
// Repository
// ---------------------------------------------------------------------------

export interface Repository {
  /** [GitLab] numeric project id, stringified. */
  id: string;
  /** [GitLab] `name` */
  name: string;
  /** [GitLab] `path_with_namespace` */
  pathWithNamespace: string;
  groupId: string;
  organizationId: string;
  /** [GitLab] `default_branch` — null when the repository has no commits. */
  defaultBranch: string | null;
  /** [GitLab] `archived` */
  archived: boolean;
  /** [GitLab] `visibility` */
  visibility: RepoVisibility;
  /** [GitLab] `created_at` (ISO date) */
  createdAt: string;
  /** [GitLab] `last_activity_at` (ISO date) — the staleness input. */
  lastActivityAt: string;
  /** [GitLab] `empty_repo` */
  emptyRepo: boolean;
  /** [GitLab] GET /projects/:id/languages — percentage by language, descending. */
  languages: Array<{ language: string; percentage: number }>;
  /** [derived] Highest-percentage language, or null when unknown. */
  primaryLanguage: string | null;
  /** [GitLab] `topics` */
  topics: string[];
  /** [GitLab] GET /projects/:id/repository/contributors — distinct authors, 90d. */
  contributorCount: number;
  /** [GitLab] `star_count` */
  starCount: number;
}

export interface OwnershipRecord {
  repositoryId: string;
  /** Owning team name, or null when neither CODEOWNERS nor members resolve one. */
  teamName: string | null;
  /**
   * How ownership was resolved.
   *  codeowners       — CODEOWNERS file in the repository [GitLab] files API
   *  group_membership — inherited from group owners [GitLab] GET /groups/:id/members
   *  unknown          — no resolvable owner
   */
  source: "codeowners" | "group_membership" | "unknown";
}

// ---------------------------------------------------------------------------
// Scans
// ---------------------------------------------------------------------------

export interface ScanRun {
  id: string;
  /** Zero-based index within the observation window. */
  week: number;
  /** ISO date the sweep started. */
  startedAt: string;
  /** Duration in seconds. [derived from job telemetry] */
  durationSeconds: number;
  /** Signature catalog version applied during this run. */
  catalogVersion: string;
  /** Number of repositories the run attempted. */
  attempted: number;
  ok: number;
  partial: number;
  failed: number;
  skipped: number;
  /** Whether the run itself completed or aborted part way. */
  status: "complete" | "degraded";
  /** Present only on degraded runs — what went wrong at the run level. */
  degradedReason: string | null;
}

/**
 * Per-repository outcome for a scan run.
 *
 * Retention: only the most recent {@link SCAN_TARGET_RETENTION_RUNS} runs keep
 * per-repository rows. Older runs keep aggregate counts on {@link ScanRun} only.
 * This mirrors how a real collector would age out detail, and it keeps the
 * dataset a sane size.
 */
export interface ScanTarget {
  scanRunId: string;
  repositoryId: string;
  outcome: ScanOutcome;
  failureReason: ScanFailureReason | null;
}

export const SCAN_TARGET_RETENTION_RUNS = 8;

// ---------------------------------------------------------------------------
// Artifact observations (append-only)
// ---------------------------------------------------------------------------

export interface ArtifactObservation {
  id: string;
  repositoryId: string;
  signatureId: string;
  scanRunId: string;
  /** ISO date of the scan run that produced this observation. Denormalized. */
  observedAt: string;
  change: ObservationChange;
  /** Concrete repository path where the artifact was found. */
  path: string;
  /** [GitLab] commit SHA that last touched the path, short form. */
  commitSha: string;
  /** [GitLab] committed_date of that commit. */
  commitDate: string;
  /** [GitLab] blob size in bytes; null for a removal. */
  sizeBytes: number | null;
}

/** Folded current-or-past state of one artifact in one repository. */
export interface ArtifactState {
  repositoryId: string;
  signatureId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  /** true when the most recent observation was not a removal. */
  present: boolean;
  removedAt: string | null;
  /** Count of `updated` observations — a revision signal, not a usage signal. */
  revisionCount: number;
  path: string;
  latestCommitSha: string;
  latestCommitDate: string;
  sizeBytes: number | null;
}

// ---------------------------------------------------------------------------
// Computed per-repository summary
// ---------------------------------------------------------------------------

export interface RepositorySummary {
  repositoryId: string;
  stage: AdoptionStage;
  /** Families with at least one artifact currently present. */
  currentToolFamilies: ToolFamily[];
  /** Families ever observed, including removed ones. */
  everToolFamilies: ToolFamily[];
  currentEvidenceCategories: EvidenceCategory[];
  /** Strongest confidence among currently present artifacts. */
  bestConfidence: Confidence | null;
  currentArtifactCount: number;
  removedArtifactCount: number;
  /** ISO date the first artifact of any kind was observed; null if never. */
  firstEnabledAt: string | null;
  /** ISO date of the most recent observation of any kind; null if never. */
  lastEvidenceAt: string | null;
  /** Outcome of the most recent scan that targeted this repository. */
  latestScanOutcome: ScanOutcome;
  latestScanFailureReason: ScanFailureReason | null;
  /** Days since `last_activity_at` relative to the dataset's "today". [derived] */
  daysSinceActivity: number;
}

// ---------------------------------------------------------------------------
// The assembled dataset
// ---------------------------------------------------------------------------

export interface Dataset {
  /** The dataset's reference "today" — all relative dates key off this. */
  generatedAt: string;
  seed: number;
  catalogVersion: string;
  organizations: Organization[];
  groups: Group[];
  repositories: Repository[];
  ownership: OwnershipRecord[];
  signatures: Signature[];
  scanRuns: ScanRun[];
  scanTargets: ScanTarget[];
  observations: ArtifactObservation[];
  artifactStates: ArtifactState[];
  summaries: RepositorySummary[];
}
