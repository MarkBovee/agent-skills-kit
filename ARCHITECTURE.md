# Architecture

How agent-skills-kit (ASK) fits together. Claude Code is the primary harness; OpenCode, Codex, GitHub Copilot, and dsh are supported through the same canonical sources. [README.md](README.md) covers installation and usage; [AGENTS.md](AGENTS.md) holds binding contributor rules, [DESIGN.md](DESIGN.md) covers presentation, and [SECURITY.md](SECURITY.md) covers safety and reporting.

## Source of truth and generated output

| Path | Role | Edit by hand? |
| --- | --- | --- |
| `skills/<name>/SKILL.md` | Canonical workflow skills (`ask-<name>` ids; `references/` for rare-case detail) | Yes |
| `commands/<name>.md` | Canonical slash commands | Yes |
| `skills/ask-pixel-art/scripts/pixel.js` | Third-party pixel-art core, an unchanged copy from [mankidev/codixel](https://github.com/mankidev/codixel) (MIT, `scripts/LICENSE` records the commit) | No: copy a newer upstream file, record its commit, and run `scripts/check-pixel-core.js` |
| `evals/` | Behavior scenarios for the canonical skills | Yes |
| `core/router-core.js` | Shared routing, lifecycle, state, frontmatter, and skill-path helpers | Yes |
| `core/git-guard.js` | Claude hook's Git command safety-net decisions | Yes |
| `hooks/hooks.json`, `scripts/agent-skills-hook.js`, `hooks/plan-status-pane.tsx`, `types/` | Claude Code hooks and the plan status mod | Yes |
| `agents/` | Claude Code subagents: `ask-worker` (Sonnet, runs routed workflow skills from a Haiku session or for large or parallel work, and may edit), read-only `ask-reviewer`, `ask-auditor`, `ask-researcher` (Sonnet), and `ask-runner` (Haiku, runs a listed set of test, check, or deploy commands and never edits) | Yes |
| `.claude-plugin/` | Plugin manifest and marketplace entry | Yes |
| `plugin.json`, `com.github.copilot/rules/` | Unified Copilot-compatible plugin manifest and host-neutral guidance; `plugin.json` scopes Copilot skills to `com.github.copilot/skills/` exclusively | Yes for `plugin.json`; guidance No: `scripts/export-platform-skills.js` |
| `plugins/agent-skills-router/`, `plugins/agent-skills-router.dsh.mjs`, `plugins/dsh-*` | OpenCode server/TUI router and dsh router preset, widget, panel prototype | Yes |
| `rules/workflow.md`, `rules/coding-standards.md`, `rules/agent-skills-kit.md` | Shared workflow mandate, full coding standards, OpenCode router rules | Yes |
| `scripts/` | Installers, updater, exporters, and every check | Yes |
| `docs/`, `assets/` | Human-facing guides and README artwork | Yes |
| `com.github.copilot/skills`, `.github/prompts`, `.github/copilot-instructions.md`, `.opencode/commands` | Copilot and OpenCode exports | No: `scripts/export-platform-skills.js` |
| `rules/claude/` | Path-scoped Claude coding standards | No: `scripts/export-claude-coding-standards.js` |

CI regenerates both exports and fails on a diff, so commit regenerated output with the source change.

## Claude Code runtime

`scripts/agent-skills-hook.js` is a dependency-free Node script. It requires `core/router-core.js` and receives each event as JSON on stdin.

| Event | What it does |
| --- | --- |
| `SessionStart` | Emits the routing table (one `Read <SKILL.md>` action per workflow) and the cost-aware default. Includes the workflow mandate only when `~/.claude/rules/agent-skills-kit.md` is not installed. Resets the announced-risk flag after compaction, and on `compact` or `resume` adds a reminder that summarized skill use is historical and the matching skills must be read again. On `compact` it also hands back the `PreCompact` ledger once. |
| `SubagentStart` | Emits the same routing table, because subagents do not inherit session context. |
| `PreCompact` | Writes the compaction ledger into session state: workflow risk and gates, pending review, ASK skills read, branch, changed files (paths only, capped), and recent `plans/*.md`. |
| `PostCompact` | Checks `compact_summary` against the section list in `rules/workflow.md` (Compact instructions) and reports missing sections on stderr with exit 2; Claude Code discards every other PostCompact output. |
| `UserPromptSubmit` | Routes the prompt with `cascadeRoute`, then adds at most one routing suggestion (`ask-debugging` only when the prompt describes a failure, see `describesFailure`), the workflow risk line with its gates and test budget (once per risk change), and the review reminder. Plain questions and slash commands get no output. The first review reminder after an edit also says how to close the gate (once per arming, tracked as `reviewHintShown`). |
| `PostToolUse` (Edit, Write, MultiEdit, NotebookEdit) | Arms the code-review reminder (`needsCodeReview`). When the edited file is human-facing prose (`isProseFilePath`: Markdown, MDX, reStructuredText, or AsciiDoc, or a bare `README`, outside `skills/`, `rules/`, `commands/`, `prompts/`, `agents/`, and `plans/` at the project root (or one level down in a dot-directory such as `.github/`) and outside host directories such as `.claude/` and `.agents/`, and not an agent-instruction file such as `AGENTS.md` or `CLAUDE.local.md`, nor the mechanical `CHANGELOG.md`), it also nudges once per session toward `ask-text-writing` (`textWritingHintShown`). |
| `PostToolUse` (Agent, Task) | Clears the reminder when a subagent reports `ASK_WORKFLOW_PASS` or `_FINDINGS` for phase `REVIEW` or `AUDIT`; `BLOCKED`, `FAILED`, and other phases do not count, and a later edit re-arms it. |
| `PostToolUse` (Skill, Read) | Clears the reminder when `ask-code-review` is loaded through the Skill tool, or when its `SKILL.md` is read from a trusted root. Loading `ask-text-writing` the same way silences the prose nudge. |

Session state is a JSON file per session under `${CLAUDE_PLUGIN_DATA}/sessions`, falling back to `~/.cache/agent-skills-kit/sessions`, pruned after 14 days. It never lives in a shared temp directory.

The plugin also ships one Claude Code mod: `hooks/hooks.json` lists `./plan-status-pane.tsx` under `modules`, with its state contract in `types/index.d.ts` (named in `plugin.json`). It runs `scripts/plan-status.js --json` from the plugin root, so `/status`, the SessionStart line, and the mod share one parser; that parser also reports `missingRefs`, repo paths a plan names in backticks that no longer exist (a light drift check), and the plan's linked `issues`. The parser makes no network calls: the SessionStart line tells the agent to read those issues, and `ask-develop` says how. It sets a status line for the focused plan, and a pane opens by itself once per session when a plan is active (`/ask-status` reopens it), with collapsible slices, a plan list (focus, show all, archive to `plans/archive/` with `mv -n`, delete through `$.fs.remove` only after a confirming press), its SVG art in `hooks/plan-status-art.ts`, and a Markdown viewer pane for the selected plan. It refreshes after file-changing tools (even a failed one) and on every prompt, and swallows its own errors so a fault never fails the person's tool call. Every refresh is awaited inside its hook, because the engine refuses a `$` used after its hook returned; pane presses are answered by a `ui.press` hook, never passed on, because the redraw drops the old Button handles. `hooks/plan-status-pane.test.tsx` runs with `claude plugin test .`. Hosts without mods use `/status`.

## Loading a skill

Skills are `disable-model-invocation: true`, so the model cannot pick them from the native listing. The hook names the file and the agent reads it with Read; leaf skills are never invoked through the native Skill tool. Users can still run any skill as a slash command (`/ask-develop`, or `/agent-skills-kit:ask-develop` for the plugin).

`core/router-core.js` owns path handling for every host:

- `askSkillsRoot()` resolves the shared root: `ASK_SKILLS_DIR`, else `~/.agents/skills`.
- `askSkillFileRef(name)` names one skill file under it (`~/` form for the default root).
- `skillReadAction(name, file?)` renders ``Read `<path>` ``; the path is backtick-quoted so directories with spaces stay one token.
- `askSkillNameFromPath(path, roots)` is the only reader-side check: it resolves real paths and accepts exactly `ask-<name>/SKILL.md` directly under a trusted root. The regex is the real guard; the `..` containment is defense in depth.

The Claude hook prefers the shared install and falls back to the copy bundled in the plugin, so a plugin-only install works. The dsh router uses absolute paths under the same root.

## Routing and lifecycle

`router-core.js` scores a prompt against phrase lists per skill (`cascadeRoute`), classifies workflow risk (`small`, `normal`, `significant`, `release-sensitive`), and derives required phases (`PLAN → EXECUTE → VALIDATE → REVIEW`, plus `ITERATE → AUDIT` and `RELEASE_GATE` at higher risk). Subagent results count only with `ASK_WORKFLOW_PASS`, `_FINDINGS`, `_BLOCKED`, or `_FAILED` plus a phase, bound to a diff identity. Routing hints are advisory: a match stays hollow until the skill file is read. Decision-tree rows come from `routingHintLines()`; never duplicate them by hand.

Other hosts reuse this core:

- **OpenCode:** `plugins/agent-skills-router/server.mjs` audits the first prompt and emits compact status; `tui.tsx` and `sidebar-status.js` present that state and reconstruct plan gates from native session history, without routing prompts.
- **dsh:** `plugins/agent-skills-router.dsh.mjs` is installed as an ask-kit preset row with `router-core.js` vendored beside it; helpers must stay at module scope, outside `apply()`.
- **Codex:** native discovery of `~/.agents/skills`; no router.
- **Copilot:** generated, automatically selectable skills in native `~/.copilot/skills`, plus modular personal instructions with an absolute-path inventory. `scripts/install-copilot.js` is the shared adapter for both installers; canonical Claude metadata remains router-driven. The `.claude-plugin/` bundle is an optional User-scope installation whose hook support must be verified per harness.
- **Copilot marketplace plugin:** the unified `agent-skills-kit` package also exposes an Agent Plugins 1.0 manifest, canonical skills, and a host-neutral rule at the repository root. It has no Claude hooks or agents in Copilot, while Claude installs the companion `.claude-plugin` metadata from the same package. `scripts/check-copilot-plugin.js` checks its catalog entry, version, manifest, and guidance; actual VS Code discovery and invocation still require a Copilot-session test.

## Status data flow

The OpenCode server publishes session status; its TUI reads that snapshot and
native message history for loaded skills and plan-gate evidence. Claude's plan
mod instead runs `scripts/plan-status.js --json` against the session directory
and renders the resulting plan snapshot. For dsh, the router appends
`ask-kit/state` events and registers the `askKit` projection; the web panel
subscribes to that projection and presents it without routing. These are
host-specific views, not interchangeable stores. See [DESIGN.md](DESIGN.md)
for their visible behavior and the component READMEs for installation details.

## Rules pipeline

- `rules/workflow.md` is the workflow mandate. The installers write it to `~/.claude/rules/agent-skills-kit.md` (with a managed marker) and into OpenCode's `AGENTS.md` section.
- `rules/coding-standards.md` is the full standard for hosts without path scoping. For Claude, `scripts/export-claude-coding-standards.js` splits it into `rules/claude/`: an always-loaded core plus one file per language with `paths:` frontmatter. Claude Code loads a scoped rule when it reads, writes, or edits a matching file. Both installers copy `rules/claude/*.md` into `~/.claude/rules/`; uninstall removes only files identical to the generated ones. Plugin-only users can run the script with `--install`.

## Subagent cost routing

`skills/ask-agent-workflows/references/model-routing.md` is the policy. On Claude Code the tiers map `light` → Haiku, `standard` → the session model at low effort or a Sonnet subagent, `deep` → Opus at medium or high effort. Workflow skills in `WORKER_SKILL_NAMES` (`scripts/agent-skills-hook.js`) get a routing line: inline on a Sonnet or Opus session, `ask-worker` on Sonnet from a Haiku session or for large or parallel work; intake stays on the session model because it asks the user questions. Prompts ending in `?` get no worker line, and `deep-research` stays on the session model. The coordinator dispatches the review and audit gates itself; the worker reports `BLOCKED` rather than starting subagents or dynamic workflows. Dynamic workflow mode in `develop` and `improve` (policy in `skills/ask-agent-workflows/references/dynamic-workflows.md`) is therefore always offered by the coordinator and started only after the user opts in (the host's Workflow tool refuses any other start), with a model tier named per stage; a coordinator that already sees the fit skips the worker, and otherwise the worker's `BLOCKED` report hands the offer back. The agent files default to Sonnet; an alias can be remapped by organization policy, so confirm the model that actually ran.

## Installation

`scripts/install.sh` and `scripts/install.ps1` must stay behaviorally aligned and idempotent. They generate dsh skills into a unique staging directory, synchronize managed skills, and remove the staging directory; no dsh skills are tracked in the repository. For Claude, `ASK_CLAUDE_MODE` picks `plugin` (CLI marketplace install), `skills` (per-skill links that never replace user directories), `off`, or `auto`. The installers also write the Claude rules above. `scripts/bootstrap.*` and `scripts/update.*` resolve the latest stable `vX.Y.Z` tag. Releases are cut from `main` after merge, never before.

Both installers invoke `scripts/install-copilot.js` after export but before shared sync, so a linked-root ownership collision is rejected before canonical synchronization can overwrite it. It copies the Copilot export (not canonical manual-only skills) into the personal native root, synchronizes manifest-owned entries, rejects unowned name collisions and aliased canonical roots, and writes all-file personal instructions with installed absolute paths. A legacy root linked to the shared install is migrated while preserving non-managed entries and the canonical target. No editor settings or workspace files are modified. `ASK_CHECK_ONLY_COPILOT=1` selects the focused native-artifact scenarios in `scripts/check-installed-artifacts.sh`; the full check also verifies both installer entrypoints.

## Checks

CI (`.github/workflows/ci.yml`) is the source of truth for what must pass; `AGENTS.md` lists the same set. Groups: plugin and manifest validity (`validate-plugin`, `check-claude-code` including `claude plugin validate --strict`), routing and lifecycle (`check-router-nudges`, `check-workflow-lifecycle`, `check-trigger-overlap`, `check-research-workflow`), host adapters (`check-dsh-plugin`, `check-opencode-v2-plugin`, `check-panel-widget`, `check-widget-live-state`), installers (`check-installed-artifacts.sh`), guidance and style (`check-code-comments`, `check-evidence-aware-communication`, `check-model-agnostic-guidance`, `check-tier-vocabulary`, `check-test-policy`, `check-tmp-usage`), generated output (`export-platform-skills`, `export-claude-coding-standards --check`), and `check-release-readiness`.

## Contributor gotchas

- **Update assertions with the wording.** When an action format or phrase changes, change the check scripts in the same commit, and assert the full form. Prove a new test discriminates by breaking the code and watching it fail.
- **Silent `catch {}` hides dead features.** A helper nested in the wrong scope threw a swallowed ReferenceError once and disabled completion steering without any failing check.
- **Intent comments.** `check-code-comments.js` wants a comment on the line before every function and before any line containing an arrow callback.
- **No shared temp paths.** `check-tmp-usage.js` rejects `os.tmpdir()` in scripts; use `fs.mkdtemp` or avoid temp paths.
- **No `CLAUDE.md` at the repo root.** The root is also the plugin root, and `claude plugin validate --strict` fails on it.
- **Installer parity.** Change `.sh` and `.ps1` together; the installed-artifact check exercises only the bash installer, so parse-check the PowerShell one (`pwsh`) at minimum.
- **After a PR merges,** its branch is deleted on the remote: fetch `origin/main` and rebase unmerged commits onto it before pushing the same branch name.
- **Evidence reuse.** Cite a passed gate by diff reference instead of repeating it; behavioral deltas get one independent delta review, mechanical deltas validation only (`AGENTS.md`).
