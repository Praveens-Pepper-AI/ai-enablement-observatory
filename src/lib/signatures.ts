import type { Signature } from "./types";

/**
 * The signature catalog.
 *
 * Each entry describes an artifact that a repository scan can find using only
 * GitLab REST API v4 calls that a read-only group token can make:
 *
 *   GET /projects/:id/repository/tree?recursive=true&ref=<default_branch>
 *   GET /projects/:id/repository/files/:file_path/raw?ref=<default_branch>
 *   GET /projects/:id/repository/commits?path=<file_path>
 *
 * Nothing here reads a developer's machine, an IDE telemetry stream, or a
 * vendor's usage API. That is the whole point, and also the whole limitation.
 */

export const CATALOG_VERSION = "2026.07.3";

export const SIGNATURES: Signature[] = [
  // ---------------------------------------------------------------- Claude Code
  {
    id: "sig.claude_code.claude_md",
    name: "CLAUDE.md",
    toolFamily: "claude_code",
    evidenceCategory: "agent_instructions",
    confidence: "high",
    detection: "path_exact",
    pattern: "CLAUDE.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "CLAUDE.md exists only to instruct Claude Code. Its presence at the repository root means someone deliberately configured the tool for this codebase.",
    caveat:
      "A file committed once and never revised may reflect a template rollout rather than sustained configuration. Revision history distinguishes the two.",
    addedIn: "2026.01.0",
  },
  {
    id: "sig.claude_code.settings",
    name: ".claude/settings.json",
    toolFamily: "claude_code",
    evidenceCategory: "agent_config",
    confidence: "high",
    detection: "path_exact",
    pattern: ".claude/settings.json",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Checked-in Claude Code settings (permissions, hooks, environment) indicate team-level rather than individual configuration.",
    caveat:
      "Does not distinguish an enforced organisational default from a team's own choice.",
    addedIn: "2026.01.0",
  },
  {
    id: "sig.claude_code.commands",
    name: ".claude/commands/*.md",
    toolFamily: "claude_code",
    evidenceCategory: "custom_commands",
    confidence: "high",
    detection: "path_glob",
    pattern: ".claude/commands/**/*.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Custom slash commands are written by hand for a specific codebase. They are among the strongest available signals of deliberate, ongoing configuration.",
    caveat:
      "Command count is not a usage count. A repository may hold twelve commands and invoke none of them.",
    addedIn: "2026.02.0",
  },
  {
    id: "sig.claude_code.agents",
    name: ".claude/agents/*.md",
    toolFamily: "claude_code",
    evidenceCategory: "custom_commands",
    confidence: "high",
    detection: "path_glob",
    pattern: ".claude/agents/**/*.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Subagent definitions require understanding the tool well enough to decompose work. Typically appears in repositories that are past first contact.",
    caveat: "Absent in teams that use the tool heavily but without subagents.",
    addedIn: "2026.04.0",
  },
  {
    id: "sig.claude_code.hooks",
    name: "Claude Code hooks block",
    toolFamily: "claude_code",
    evidenceCategory: "agent_config",
    confidence: "medium",
    detection: "file_key",
    pattern: ".claude/settings.json",
    matchDetail: "$.hooks",
    gitlabSource: "GET /projects/:id/repository/files/.claude%2Fsettings.json/raw",
    rationale:
      "Hooks wire the agent into local tooling — formatters, test runners, policy gates. They imply the tool is part of a workflow, not a trial.",
    caveat:
      "Requires reading file contents, so it is unavailable for repositories where the tree walk succeeded but blob reads were rate limited.",
    addedIn: "2026.04.0",
  },
  {
    id: "sig.claude_code.cli_dependency",
    name: "@anthropic-ai/claude-code dependency",
    toolFamily: "claude_code",
    evidenceCategory: "dependency_manifest",
    confidence: "medium",
    detection: "dependency_name",
    pattern: "package.json",
    matchDetail: "@anthropic-ai/claude-code",
    gitlabSource: "GET /projects/:id/repository/files/package.json/raw",
    rationale:
      "Pinning the CLI as a dev dependency indicates the team wants a reproducible agent version across contributors and CI.",
    caveat:
      "JavaScript-ecosystem only. A Python or Go repository using the same tool leaves no manifest trace.",
    addedIn: "2026.05.0",
  },

  // ----------------------------------------------------------- Codex / AGENTS.md
  {
    id: "sig.codex.agents_md",
    name: "AGENTS.md",
    toolFamily: "codex",
    evidenceCategory: "agent_instructions",
    confidence: "high",
    detection: "path_exact",
    pattern: "AGENTS.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "AGENTS.md is the cross-vendor agent instruction convention popularised by Codex and now read by several tools.",
    caveat:
      "Because multiple tools read it, its presence attributes to a convention rather than to one vendor. Counted under Codex here, and stated as such.",
    addedIn: "2026.01.0",
  },
  {
    id: "sig.codex.config",
    name: ".codex/config.toml",
    toolFamily: "codex",
    evidenceCategory: "agent_config",
    confidence: "high",
    detection: "path_exact",
    pattern: ".codex/config.toml",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Repository-scoped Codex configuration — model, approval policy, sandbox mode — committed for the whole team.",
    caveat: "Most Codex configuration lives in the user's home directory and is invisible to us.",
    addedIn: "2026.03.0",
  },
  {
    id: "sig.codex.nested_agents",
    name: "Nested AGENTS.md files",
    toolFamily: "codex",
    evidenceCategory: "agent_instructions",
    confidence: "medium",
    detection: "path_glob",
    pattern: "**/AGENTS.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Per-package instruction files in a monorepo indicate the convention has been adopted by more than one team inside a single repository.",
    caveat:
      "Inflates artifact counts in monorepos relative to polyrepos. Repository-level metrics de-duplicate; artifact-level metrics do not.",
    addedIn: "2026.05.0",
  },

  // ------------------------------------------------------------------- Copilot
  {
    id: "sig.copilot.instructions",
    name: ".github/copilot-instructions.md",
    toolFamily: "copilot",
    evidenceCategory: "agent_instructions",
    confidence: "high",
    detection: "path_exact",
    pattern: ".github/copilot-instructions.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Custom repository instructions consumed by Copilot Chat. Deliberate, repository-specific configuration.",
    caveat:
      "A .github directory in a GitLab-hosted repository often survives a migration from GitHub. Check the file's commit date against the repository's import date.",
    addedIn: "2026.01.0",
  },
  {
    id: "sig.copilot.vscode_settings",
    name: "Copilot keys in .vscode/settings.json",
    toolFamily: "copilot",
    evidenceCategory: "ide_config",
    confidence: "medium",
    detection: "file_key",
    pattern: ".vscode/settings.json",
    matchDetail: "github.copilot.*",
    gitlabSource: "GET /projects/:id/repository/files/.vscode%2Fsettings.json/raw",
    rationale:
      "Committed editor settings that enable or tune Copilot for everyone who opens the repository.",
    caveat:
      "Frequently includes `github.copilot.enable: false` for specific file types. Presence of the key is not the same as enablement — we record the key and its value.",
    addedIn: "2026.02.0",
  },
  {
    id: "sig.copilot.prompt_files",
    name: ".github/prompts/*.prompt.md",
    toolFamily: "copilot",
    evidenceCategory: "custom_commands",
    confidence: "high",
    detection: "path_glob",
    pattern: ".github/prompts/**/*.prompt.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "Reusable prompt files authored for the repository's own workflows.",
    caveat: "Newer convention; under-represents teams on older Copilot versions.",
    addedIn: "2026.06.0",
  },

  // -------------------------------------------------------------------- Cursor
  {
    id: "sig.cursor.rules_legacy",
    name: ".cursorrules",
    toolFamily: "cursor",
    evidenceCategory: "agent_instructions",
    confidence: "high",
    detection: "path_exact",
    pattern: ".cursorrules",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "The original Cursor project-rules file. Unambiguous.",
    caveat:
      "Deprecated in favour of .cursor/rules/. Its presence alone may indicate a stale configuration rather than current use.",
    addedIn: "2026.01.0",
  },
  {
    id: "sig.cursor.rules_dir",
    name: ".cursor/rules/*.mdc",
    toolFamily: "cursor",
    evidenceCategory: "custom_commands",
    confidence: "high",
    detection: "path_glob",
    pattern: ".cursor/rules/**/*.mdc",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Scoped, glob-targeted rule files — the current Cursor convention and a sign of maintained configuration.",
    caveat: "None material.",
    addedIn: "2026.03.0",
  },
  {
    id: "sig.cursor.ignore",
    name: ".cursorignore",
    toolFamily: "cursor",
    evidenceCategory: "agent_config",
    confidence: "medium",
    detection: "path_exact",
    pattern: ".cursorignore",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Excludes paths from indexing — usually added after a team has hit a real indexing or secret-exposure concern.",
    caveat: "Sometimes added pre-emptively by a platform team across many repositories at once.",
    addedIn: "2026.04.0",
  },

  // -------------------------------------------------------------------- Gemini
  {
    id: "sig.gemini.gemini_md",
    name: "GEMINI.md",
    toolFamily: "gemini",
    evidenceCategory: "agent_instructions",
    confidence: "high",
    detection: "path_exact",
    pattern: "GEMINI.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "Context file read by the Gemini CLI and Code Assist.",
    caveat: "None material.",
    addedIn: "2026.02.0",
  },
  {
    id: "sig.gemini.settings",
    name: ".gemini/settings.json",
    toolFamily: "gemini",
    evidenceCategory: "agent_config",
    confidence: "high",
    detection: "path_exact",
    pattern: ".gemini/settings.json",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "Repository-scoped Gemini CLI configuration, including tool allowlists.",
    caveat: "None material.",
    addedIn: "2026.04.0",
  },

  // ----------------------------------------------------------- MCP / internal
  {
    id: "sig.mcp.root_config",
    name: ".mcp.json",
    toolFamily: "mcp_internal",
    evidenceCategory: "mcp_config",
    confidence: "high",
    detection: "path_exact",
    pattern: ".mcp.json",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "Declares Model Context Protocol servers available to any MCP-aware client in this repository. Vendor-neutral and strongly indicative of an integrated setup.",
    caveat:
      "Vendor-neutral by design, so it cannot be attributed to a specific tool family. Reported under MCP / internal platform.",
    addedIn: "2026.02.0",
  },
  {
    id: "sig.mcp.vscode_config",
    name: ".vscode/mcp.json",
    toolFamily: "mcp_internal",
    evidenceCategory: "mcp_config",
    confidence: "high",
    detection: "path_exact",
    pattern: ".vscode/mcp.json",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "Editor-scoped MCP server declarations committed for the team.",
    caveat: "None material.",
    addedIn: "2026.05.0",
  },
  {
    id: "sig.mcp.internal_server",
    name: "Internal MCP server reference",
    toolFamily: "mcp_internal",
    evidenceCategory: "mcp_config",
    confidence: "medium",
    detection: "file_key",
    pattern: ".mcp.json",
    matchDetail: "mcp.internal.* server URL",
    gitlabSource: "GET /projects/:id/repository/files/.mcp.json/raw",
    rationale:
      "A server hosted on the internal platform domain shows the enterprise's own AI infrastructure is being consumed, not only vendor defaults.",
    caveat: "Depends on hostname conventions holding across the estate.",
    addedIn: "2026.06.0",
  },
  {
    id: "sig.internal.ci_job",
    name: "AI job in .gitlab-ci.yml",
    toolFamily: "mcp_internal",
    evidenceCategory: "ci_integration",
    confidence: "medium",
    detection: "ci_job_reference",
    pattern: ".gitlab-ci.yml",
    matchDetail: "job image or script referencing an AI assistant image",
    gitlabSource: "GET /projects/:id/repository/files/.gitlab-ci.yml/raw",
    rationale:
      "An agent invoked from CI is automation, not assistance — the clearest evidence that AI work has been wired into a delivery pipeline.",
    caveat:
      "A defined job may be manual-only or never triggered. Pipeline execution counts are out of scope for a repository-contents scan.",
    addedIn: "2026.05.0",
  },
  {
    id: "sig.internal.sdk_dependency",
    name: "Model SDK in a dependency manifest",
    toolFamily: "mcp_internal",
    evidenceCategory: "dependency_manifest",
    confidence: "low",
    detection: "dependency_name",
    pattern: "package.json | requirements.txt | pyproject.toml | go.mod",
    matchDetail: "anthropic | openai | @google/genai",
    gitlabSource: "GET /projects/:id/repository/files/:manifest/raw",
    rationale:
      "Indicates the repository builds an AI-powered product feature. Included because leadership asks about it, and separated because it is a different question.",
    caveat:
      "This is AI *in* the product, not AI *assisting the developers*. It is excluded from the headline enablement rate and only ever shown as its own category.",
    addedIn: "2026.06.0",
  },

  // -------------------------------------------------- Heuristic (low confidence)
  {
    id: "sig.heuristic.gitignore_agent_paths",
    name: "Agent paths in .gitignore",
    toolFamily: "unattributed",
    evidenceCategory: "agent_config",
    confidence: "low",
    detection: "file_key",
    pattern: ".gitignore",
    matchDetail: ".claude/settings.local.json | .aider* | .cursor/",
    gitlabSource: "GET /projects/:id/repository/files/.gitignore/raw",
    rationale:
      "Teams often ignore an agent's local scratch files long before they commit any configuration. This catches quiet adoption that leaves no other trace.",
    caveat:
      "The weakest signal we carry. An entry may be inherited from a template, or added by one developer for one week. Never treat a repository whose only evidence is this as configured — filter to high confidence to exclude it.",
    addedIn: "2026.07.0",
  },
  {
    id: "sig.heuristic.contributing_mention",
    name: "Assistant named in CONTRIBUTING.md",
    toolFamily: "unattributed",
    evidenceCategory: "governance",
    confidence: "low",
    detection: "file_key",
    pattern: "CONTRIBUTING.md",
    matchDetail: "a named AI assistant in a contribution or review section",
    gitlabSource: "GET /projects/:id/repository/files/CONTRIBUTING.md/raw",
    rationale:
      "Contribution guidance that tells people how to use, or not use, an assistant means the team has an explicit position.",
    caveat:
      "A prohibition reads identically to an endorsement at match time. Both are counted as 'the topic is addressed here', nothing more.",
    addedIn: "2026.07.0",
  },

  // -------------------------------------------------------- Other / governance
  {
    id: "sig.other.aider",
    name: ".aider.conf.yml",
    toolFamily: "other_assistant",
    evidenceCategory: "agent_config",
    confidence: "high",
    detection: "path_exact",
    pattern: ".aider.conf.yml",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "Committed Aider configuration.",
    caveat: "Long tail; small absolute numbers.",
    addedIn: "2026.03.0",
  },
  {
    id: "sig.other.windsurf",
    name: ".windsurfrules",
    toolFamily: "other_assistant",
    evidenceCategory: "agent_instructions",
    confidence: "high",
    detection: "path_exact",
    pattern: ".windsurfrules",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale: "Committed Windsurf project rules.",
    caveat: "Long tail; small absolute numbers.",
    addedIn: "2026.04.0",
  },
  {
    id: "sig.governance.ai_policy",
    name: "docs/ai-usage-policy.md",
    toolFamily: "other_assistant",
    evidenceCategory: "governance",
    confidence: "low",
    detection: "path_glob",
    pattern: "docs/{ai-usage-policy,ai-policy,AI_POLICY}.md",
    gitlabSource: "GET /projects/:id/repository/tree (recursive)",
    rationale:
      "A local policy document shows the team has considered governance. Useful for compliance reporting.",
    caveat:
      "Says nothing about whether any tool is configured. Never counted toward the enablement rate.",
    addedIn: "2026.06.0",
  },
];

export const SIGNATURE_BY_ID: ReadonlyMap<string, Signature> = new Map(
  SIGNATURES.map((s) => [s.id, s]),
);

/**
 * Signatures excluded from the headline "AI-enabled repository" rate.
 *
 * `sdk_dependency` measures AI inside the product; `ai_policy` measures paperwork.
 * Neither means a developer tool has been configured, so neither may inflate the
 * number an executive reads first.
 */
export const NON_ENABLEMENT_SIGNATURE_IDS: ReadonlySet<string> = new Set([
  "sig.internal.sdk_dependency",
  "sig.governance.ai_policy",
]);

export function isEnablementSignature(signatureId: string): boolean {
  return !NON_ENABLEMENT_SIGNATURE_IDS.has(signatureId);
}
