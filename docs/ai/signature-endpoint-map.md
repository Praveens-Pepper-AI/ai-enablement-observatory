# Signature → endpoint map

Generated from `src/lib/signatures.ts` at catalogue version **2026.07.3**
(27 signatures). The catalogue is the source of truth — if it and this
file disagree, the catalogue is right and this file is stale.

Two of the 27 are **excluded from the enablement rate by design**: a model SDK in
a manifest means the team is *building* an AI feature, and a local policy
document means somebody wrote one. Neither means a developer tool was configured.
They are catalogued, filterable and shown in the evidence drawer, and they never
reach the headline. See `docs/DECISIONS.md`.

## Cost split

| Needs | Signatures | Calls |
|---|---|---|
| File tree only | **19** | one per repository |
| Blob contents | **8** | one per candidate file, only where the tree showed it |

The 8 content-based signatures are the ones that go dark when a scan degrades.
That is the origin of the `partial` outcome, and downstream it is where unknown
transitions on the Adoption Story page come from.

---

## Tree-only signatures (19)

One recursive tree call answers all of these. Match against the returned paths.

`GET /projects/:id/repository/tree?recursive=true&ref=<default_branch>`

| Signature | Pattern | Method | Family | Confidence |
|---|---|---|---|---|
| `sig.claude_code.claude_md` | `CLAUDE.md` | path_exact | claude_code | high |
| `sig.claude_code.settings` | `.claude/settings.json` | path_exact | claude_code | high |
| `sig.claude_code.commands` | `.claude/commands/**/*.md` | path_glob | claude_code | high |
| `sig.claude_code.agents` | `.claude/agents/**/*.md` | path_glob | claude_code | high |
| `sig.codex.agents_md` | `AGENTS.md` | path_exact | codex | high |
| `sig.codex.config` | `.codex/config.toml` | path_exact | codex | high |
| `sig.codex.nested_agents` | `**/AGENTS.md` | path_glob | codex | medium |
| `sig.copilot.instructions` | `.github/copilot-instructions.md` | path_exact | copilot | high |
| `sig.copilot.prompt_files` | `.github/prompts/**/*.prompt.md` | path_glob | copilot | high |
| `sig.cursor.rules_legacy` | `.cursorrules` | path_exact | cursor | high |
| `sig.cursor.rules_dir` | `.cursor/rules/**/*.mdc` | path_glob | cursor | high |
| `sig.cursor.ignore` | `.cursorignore` | path_exact | cursor | medium |
| `sig.gemini.gemini_md` | `GEMINI.md` | path_exact | gemini | high |
| `sig.gemini.settings` | `.gemini/settings.json` | path_exact | gemini | high |
| `sig.mcp.root_config` | `.mcp.json` | path_exact | mcp_internal | high |
| `sig.mcp.vscode_config` | `.vscode/mcp.json` | path_exact | mcp_internal | high |
| `sig.other.aider` | `.aider.conf.yml` | path_exact | other_assistant | high |
| `sig.other.windsurf` | `.windsurfrules` | path_exact | other_assistant | high |
| `sig.governance.ai_policy` | `docs/{ai-usage-policy,ai-policy,AI_POLICY}.md` | path_glob | other_assistant | low |

---

## Content-based signatures (8)

Fetch the blob **only** when the tree showed the file exists. Parse it — never
substring-match, or a key inside a comment counts as evidence.

| Signature | File to fetch | Look for | Method | Confidence |
|---|---|---|---|---|
| `sig.claude_code.hooks` | `.claude/settings.json` | $.hooks | file_key | medium |
| `sig.claude_code.cli_dependency` | `package.json` | @anthropic-ai/claude-code | dependency_name | medium |
| `sig.copilot.vscode_settings` | `.vscode/settings.json` | github.copilot.* | file_key | medium |
| `sig.mcp.internal_server` | `.mcp.json` | mcp.internal.* server URL | file_key | medium |
| `sig.internal.ci_job` | `.gitlab-ci.yml` | job image or script referencing an AI assistant image | ci_job_reference | medium |
| `sig.internal.sdk_dependency` | `package.json | requirements.txt | pyproject.toml | go.mod` | anthropic | openai | @google/genai | dependency_name | low |
| `sig.heuristic.gitignore_agent_paths` | `.gitignore` | .claude/settings.local.json | .aider* | .cursor/ | file_key | low |
| `sig.heuristic.contributing_mention` | `CONTRIBUTING.md` | a named AI assistant in a contribution or review section | file_key | low |

### Exact endpoints

| Signature | Endpoint |
|---|---|
| `sig.claude_code.hooks` | `GET /projects/:id/repository/files/.claude%2Fsettings.json/raw` |
| `sig.claude_code.cli_dependency` | `GET /projects/:id/repository/files/package.json/raw` |
| `sig.copilot.vscode_settings` | `GET /projects/:id/repository/files/.vscode%2Fsettings.json/raw` |
| `sig.mcp.internal_server` | `GET /projects/:id/repository/files/.mcp.json/raw` |
| `sig.internal.ci_job` | `GET /projects/:id/repository/files/.gitlab-ci.yml/raw` |
| `sig.internal.sdk_dependency` | `GET /projects/:id/repository/files/:manifest/raw` |
| `sig.heuristic.gitignore_agent_paths` | `GET /projects/:id/repository/files/.gitignore/raw` |
| `sig.heuristic.contributing_mention` | `GET /projects/:id/repository/files/CONTRIBUTING.md/raw` |

---

## Excluded from the enablement rate

**`sig.internal.sdk_dependency`** — Model SDK in a dependency manifest  
This is AI *in* the product, not AI *assisting the developers*. It is excluded from the headline enablement rate and only ever shown as its own category.

**`sig.governance.ai_policy`** — docs/ai-usage-policy.md  
Says nothing about whether any tool is configured. Never counted toward the enablement rate.


---

## Every signature's caveat

These travel with the number on screen — the evidence drawer and the catalogue
page both render them. They are not footnotes to be summarised away.

| Signature | Caveat |
|---|---|
| `sig.claude_code.claude_md` | A file committed once and never revised may reflect a template rollout rather than sustained configuration. Revision history distinguishes the two. |
| `sig.claude_code.settings` | Does not distinguish an enforced organisational default from a team's own choice. |
| `sig.claude_code.commands` | Command count is not a usage count. A repository may hold twelve commands and invoke none of them. |
| `sig.claude_code.agents` | Absent in teams that use the tool heavily but without subagents. |
| `sig.claude_code.hooks` | Requires reading file contents, so it is unavailable for repositories where the tree walk succeeded but blob reads were rate limited. |
| `sig.claude_code.cli_dependency` | JavaScript-ecosystem only. A Python or Go repository using the same tool leaves no manifest trace. |
| `sig.codex.agents_md` | Because multiple tools read it, its presence attributes to a convention rather than to one vendor. Counted under Codex here, and stated as such. |
| `sig.codex.config` | Most Codex configuration lives in the user's home directory and is invisible to us. |
| `sig.codex.nested_agents` | Inflates artifact counts in monorepos relative to polyrepos. Repository-level metrics de-duplicate; artifact-level metrics do not. |
| `sig.copilot.instructions` | A .github directory in a GitLab-hosted repository often survives a migration from GitHub. Check the file's commit date against the repository's import date. |
| `sig.copilot.vscode_settings` | Frequently includes `github.copilot.enable: false` for specific file types. Presence of the key is not the same as enablement — we record the key and its value. |
| `sig.copilot.prompt_files` | Newer convention; under-represents teams on older Copilot versions. |
| `sig.cursor.rules_legacy` | Deprecated in favour of .cursor/rules/. Its presence alone may indicate a stale configuration rather than current use. |
| `sig.cursor.rules_dir` | None material. |
| `sig.cursor.ignore` | Sometimes added pre-emptively by a platform team across many repositories at once. |
| `sig.gemini.gemini_md` | None material. |
| `sig.gemini.settings` | None material. |
| `sig.mcp.root_config` | Vendor-neutral by design, so it cannot be attributed to a specific tool family. Reported under MCP / internal platform. |
| `sig.mcp.vscode_config` | None material. |
| `sig.mcp.internal_server` | Depends on hostname conventions holding across the estate. |
| `sig.internal.ci_job` | A defined job may be manual-only or never triggered. Pipeline execution counts are out of scope for a repository-contents scan. |
| `sig.internal.sdk_dependency` | This is AI *in* the product, not AI *assisting the developers*. It is excluded from the headline enablement rate and only ever shown as its own category. |
| `sig.heuristic.gitignore_agent_paths` | The weakest signal we carry. An entry may be inherited from a template, or added by one developer for one week. Never treat a repository whose only evidence is this as configured — filter to high confidence to exclude it. |
| `sig.heuristic.contributing_mention` | A prohibition reads identically to an endorsement at match time. Both are counted as 'the topic is addressed here', nothing more. |
| `sig.other.aider` | Long tail; small absolute numbers. |
| `sig.other.windsurf` | Long tail; small absolute numbers. |
| `sig.governance.ai_policy` | Says nothing about whether any tool is configured. Never counted toward the enablement rate. |
