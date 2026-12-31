# Changelog

All notable changes to `agent-skills-kit` live here.

Format follows Keep a Changelog. Stable releases use SemVer tags in `vX.Y.Z` form.

## Unreleased

## [3.5.0] - 2026-12-31

### Added

- Plans can name the issues they come from: `issues: 211, 212` or full URLs in the frontmatter. `/status` lists them and the session-start line tells a fresh session to read their current status first (#207).
- Develop: reads the linked issues when it resumes a plan and before it calls one done, reports per issue what changed, and never writes to an issue unless asked (#207).

## [3.4.0] - 2026-12-31

### Added

- Design: a step that settles the shared interaction controls (dialog, menu, toast, busy state, side panel, empty and error state) and one confirmation pattern before pages are built. It compares standard UI frameworks, also for server-rendered and Rust apps, before anything is built by hand. Also a ban on native `alert()`, `confirm()` and `prompt()` in a product UI, and a delete walkthrough in the delivery checklist (#212).
- Develop: a gate that sends row actions and pages with actions to that step, also when the request never mentions design (#212).
- GitHub inbox: every command, parameter, limit and version in a reply is checked against the source before the draft is shown or posted (#211).

## [3.3.1] - 2026-12-27

### Fixed

- Pixel art: `references/rendering.md` names the `screen` blend mode for bloom and separates upright window glass from level mirroring surfaces; the pointer in the skill no longer promises an order and costs the reference does not give.

## [3.3.0] - 2026-12-26

### Added

- Pixel art: `references/rendering.md`, the pixel form of bloom, color grading, planar reflections, material response, light in the air and seeded repeated units, with the asset inventory, the cost check and one behavior scenario.

## [3.2.0] - 2026-12-22

### Changed

- Plan status pane: SVG icons, an animated progress ring, slim slice bars, and per-plan buttons to delete (asks first) or archive. The focused plan is drawn as framed cards (header with the last gate, next item, slices, missing files, plan list), long titles wrap instead of being cut, and a finished active plan reads "ready to close".

### Fixed

- Missing-file check: a path written relative to a subfolder (`modules/a.py` for `src/pkg/modules/a.py`) is no longer reported as gone.

## [3.1.3] - 2026-12-15

### Added

- Restricted-permissions installation guidance and an explicit Claude skills-mode workaround for environments that cannot access or authenticate plugin marketplaces.

### Changed

- Unified Claude Code and GitHub Copilot packaging as one `agent-skills-kit` plugin with shared skills and host-neutral guidance.
- Copilot skills are now generated into `com.github.copilot/skills/`, and the root `plugin.json` scopes them there exclusively. Claude's canonical `skills/` stay router-controlled (`disable-model-invocation`), and the Copilot copies keep automatic selection. The pre-3.1.3 `.github/skills/` export is removed. The `plugins/copilot-agent-plugin` references were stale and are dropped.

## [3.1.2] - 2026-12-15

### Changed

- Pixel-art scene guidance now covers reference-matched comparisons, integrated lighting and perspective, weather layers, clipping, and visual regression checks without relying on project-specific skills. Behavior changes have not been measured with evals.

## [3.1.1] - 2026-12-15

### Fixed

- Windows PowerShell 5.1 now decodes `scripts/install.ps1` consistently, preventing Unicode parser failures during installation.

## [3.1.0] - 2026-12-14

### Added

- A separate Copilot agent plugin bundles the generated Copilot skills and workflow guidance in the ASK marketplace. VS Code installation, automatic selection, and update behavior have not yet been verified in a Copilot session.

## [3.0.0] - 2026-12-12

Pixel art gets a code core, and guidance is trimmed for current models. None of the behavior changes below are measured with evals.

### Added

- **Pixel-art core.** `ask-pixel-art` ships `scripts/pixel.js`: PNG and GIF, sprite sheets, reference image to sprite, bones and spines, fire, smoke, beams and explosions, and scene drawing. It is an unchanged copy of `core/pixel.js` from [mankidev/codixel](https://github.com/mankidev/codixel) at `604a9dc` (MIT, © 2026 mankidev). Whether results match Codixel has not been measured.
- Pixel-art references for the core API, reference images, animation, effects, and craft, three new eval scenarios, and `check-pixel-core.js` in CI.

### Changed

- **Pixel art asks for a picture first** for a creature, character, face, vehicle, or other organic subject, before drawing it from memory.
- **Delegation is conditional.** `agent-workflows` and `improve` no longer default to a subagent, and the router no longer turns `light` skills into `prefer-subagent`; delegate when independence, parallel work, or a cleaner main context pays for it. The hook's chore hint is worded as an option.
- **One comment check.** The intent-comment rule stays; `develop`, `verification`, and `improve` no longer repeat the check. The repository's comment check covers it, or review where there is none.
- **Smell scan.** `verification` scans from `significant` work up; the combined review checks changed lines for unbounded loops, N+1 queries, sync-over-async, and swallowed exceptions.
- **Gate briefs.** A tool-call ceiling is an optional safety net, the 40-line report cap is gone, and fixed 30/60/120 second subagent timeouts are replaced by the host's timeout.
- **`object` rule.** The two coding-standards rules no longer contradict each other: `object` with safe casting is allowed only at a boundary where the shape is not known.
- **Plain wording** instead of "hard gate" and "non-negotiable" in the style and comment rules.
- **`develop` is shorter.** Staged delegation and dynamic workflows moved to `references/staged-and-dynamic.md`.

### Fixed

- `install.sh` passes paths to Node as arguments, so it works under Git Bash on Windows.
- `check-installed-artifacts.sh` runs on Windows, runs its scenario groups in parallel in separate repository copies, and skips link assertions where symlinks are unavailable.
- `check-workflow-lifecycle.js` accepts CRLF sources.
- `eval-skill-behavior.js` keeps the user's own rules out of a run and reports cost, tokens, and turns; adds `--repeat` and `--case`.

## [2.25.0] - 2026-12-11

### Added

- **Quick tools in the development flow.** `develop` gains a focused tool gate: reuse an existing project tool first, build a small script, preview, scenario switcher, or comparison view only when the same check runs a third time or a repeated subtask is delegated, label it disposable or kept, label mock data, and prove it exercises the behavior. `agent-workflows` briefs workers on one shared tool and a fixed output format, `design` and `pixel-art` point to it for previews and comparisons.
- **Summary action lines.** `summary` adds a conditional `Action needed` line first and a conditional `Next` line last, concrete time estimates, and cause-and-fix error wording, adapted from the MIT-licensed `ayghri/i-have-adhd` skill without its persistence, list caps, or recap ban.

### Changed

- **Stop rule for validation loops.** `develop` requires the exact error, command, and exit code before a delegated blocker counts, a stated lifetime before an ephemeral test environment is rebuilt, focused tests while implementing and the full suite at completed boundaries, and a stop with a reported limitation after two identical failures. Security checks and final validation stay required.

## [2.24.0] - 2026-12-10

### Added

- **Repository documentation migration.** `ask-documentation` inventories and verifies project documentation, proposes an approval-gated migration, and preserves specialized guidance and generated sources.

## [2.23.2] - 2026-12-10

### Added

- **GitHub inbox planning.** `ask-gh-inbox` triages PR conversations, applies clearly matching existing issue labels, proposes missing labels, and recommends release scope and relevant PRs without merging or publishing.

## [2.23.1] - 2026-12-10

### Fixed

- **Global Copilot skill discovery.** Both installers now deploy the Copilot-specific skill catalog to the native personal skills directory, with automatic selection enabled independently of the Claude router. Global instructions include every skill's installed absolute path and an all-files activation pattern. Refreshes preserve unrelated user skills, reject unowned name collisions, and migrate a legacy shared-root link without modifying canonical skills. Bundled resource references no longer assume the current project contains ASK.

## [2.23.0] - 2026-12-08

### Added

- **Intake gate before mechanical runs.** Before dispatching `ask-runner` or `ask-worker`, the coordinator checks that the brief names the working directory, ordered commands, phase, log directory, and the approved command for any deploy or release. Anything unclear goes to `ask-intake` on the session model first. The runner reports `BLOCKED` on a brief with a missing working directory, command list, or phase.

## [2.22.1] - 2026-12-07

### Fixed

- **`ask-runner` log directory from subdirectories.** A relative log directory now resolves against the repository root, so a run started from a subdirectory writes to and checks the same git-ignored `logs/` directory instead of reporting `BLOCKED`.

## [2.22.0] - 2026-12-07

### Added

- **`ask-runner` Haiku subagent.** Runs a named, ordered list of test, check, or deploy commands on Haiku at low effort. It writes each command's full output to `logs/ask-runner/<run-id>/` and reports exit codes, log paths, and the first error line, so the coordinator opens only the logs it needs. It never edits or stages files, and it commits, pushes, tags, or publishes only through a command the user approved. It checks that the log directory is git-ignored before running anything. Routing lives in `ask-agent-workflows` model-routing ("Mechanical runs").

## [2.21.0] - 2026-12-06

### Added

- **Hi-bit shading and finer grids in pixel art.** `ask-pixel-art` keeps one pixel size per scene: a layer moved to a finer grid is redrawn natively, keeps its forms and spends the extra pixels on light, checked side by side against the coarse version. Light is a value per pixel turned into a ramp step last, with in-between steps and dither only along turns; light pools fade in narrower bands with a checker on each edge. Inspection enlarges every joint in every light state so nothing floats, and art the user drew themselves is used pixel for pixel. The scenes reference adds methods for clouds, mountains and near conifers.
## [2.20.0] - 2026-12-05

### Added

- **2.5D volumetric pixel-art scenes.** `ask-pixel-art` now separates `sprite-2d` from `scene-2.5d`, with isometric and controlled-orthographic projection, three-dimensional geometry, architectural cutaways, stepped face lighting, ambient occlusion, cast shadows and material-specific texture ramps. Desktop and mobile compositions share one scene geometry.
- **Volumetric routing coverage.** The router now recognizes isometric, 2.5D, volumetric and cutaway pixel-art prompts, and dsh host documentation distinguishes optional project discovery from installer-generated dsh skills.

## [2.19.2] - 2026-12-02

### Changed

- **Light and live data in pixel art.** `ask-pixel-art` treats a supplied reference image as authoritative, adds a step for lighting a scene (a pool per source, emitters, ambient occlusion, a quantised data-driven tint), and adds rules for scenes that follow live data: numbers stay in the UI, a missing or unavailable input draws off, and the mapping lives in a pure, tested function.

## [2.19.1] - 2026-12-01

### Changed

- **Native-resolution pixel art.** `ask-pixel-art` fixes the source width and height first and draws on that grid. Enlarged images are separate previews made with whole-number nearest-neighbor scaling, and the native source is always delivered with its size checked.

## [2.19.0] - 2026-12-01

### Added

- **Prior art first.** For substantial new work, `ask-develop` looks for existing libraries and plugins and `ask-design` for components and UI libraries, each with license, identity, and performance checks, and both ask before adding a runtime dependency. Small edits and fixes skip the search.
- **New applications.** Before scaffolding, `ask-develop` looks at existing apps, including small recent ones by individual makers, and recommends a language with a runner-up. Small apps are judged on their code rather than their stars.
- **Reuse decision in plans and reviews.** `ask-intake` names candidates, and `ask-code-review` reports a new dependency without a recorded decision.

### Changed

- **Evals default to Haiku.** Both eval scripts now run on Haiku, behavior judge included, and the workflow mandate says to use the smallest model tier for evals. The behavior eval now tells the agent to read skills from the checkout instead of an older installed copy.
- **Pixel art references.** `ask-pixel-art` now looks online for references before drawing a new subject, studies them, and draws original art. It no longer waits to be asked.

## [2.18.0] - 2026-12-01

### Added

- **`ask-pixel-art` skill.** Draws and animates sprites, icons, tiles, and scenes in code, with no art editor. It fixes the recognizable features first, sizes the grid to the smallest one, and requires an enlarged look at every subject before it counts as done. `/pixel-art` runs it. Several checks were informed by [codixel](https://github.com/mankidev/codixel) (MIT); no text or code was copied.

## [2.17.0] - 2026-12-01

### Added

- **Plan pane opens by itself.** The Claude Code mod opens the plan status pane once per session as soon as a plan is active, at startup or when a plan becomes active later. A pane you close stays closed; `/ask-status` opens it again.
- **Instruction audit mode (#177).** `ask-session-review` can check a project's instructions against many past sessions: condensed transcripts, read-only reviewers with a COVERED / PARTLY / MISSING verdict, a repository check, and proposed changes for approval.
- **Running-version check (#176).** `ask-verification` requires proof that the running artifact is the candidate, after the last restart, before a smoke, acceptance, or live check counts as evidence.

### Fixed

- **Plans outside `plans/` (#174).** A root `.ask.json` with `{"plans": ["docs/*-plan.md"]}` points the status overview, the SessionStart hook, and the compaction ledger at the repository's own plan location. When no plan is found, `/status` says where it looked and how to configure it. Intake now names `plans/<slug>.md` as the default and tells the agent to register any other location.
- **Status shown automatically.** SessionStart also sends the active plan lines as a `systemMessage`, so you see them at startup, resume, and after compaction without running `/status`.

## [2.16.0] - 2026-11-18

### Changed

- **Opus at low effort as the session default.** Model routing now treats tiers as model plus effort: `standard` is the session model at low effort or a Sonnet subagent, `deep` is Opus at medium or high effort. On a Sonnet or Opus session, workflow skills run inline instead of in a cold Sonnet worker; the hook sends them to `ask-worker` only from a Haiku session or for large or parallel work. Skills and docs say to raise effort before switching model. Review and audit stay on independent Sonnet subagents.

## [2.15.0] - 2026-11-17

### Added

- **Drift check for plans.** `plan-status.js` reports `missingRefs`: repo paths a plan names in backticks that no longer exist. `/status` lists them, the `/ask-status` pane shows them under the plan, and `ask-develop`'s closing check asks to update the plan or restore the file before closing. A light take on the Elephant-Goldfish drift report.

### Fixed

- **Plan status mod robustness.** A fault in the mod's refresh no longer surfaces in the person's tool call; a failed tool still refreshes; plans edited outside Claude's tools show up on the next prompt.
- **Plan parser.** One unreadable entry in `plans/` (a directory named `x.md`, a broken link) no longer empties the list, and headings or checkboxes inside code fences are ignored.
- **Behavior eval.** `eval-skill-behavior.js` stops at the first failed `claude` run (not signed in, non-zero exit) with the reason, instead of grading every case as a miss.

## [2.14.0] - 2026-11-17

### Added

- **Plan status mod for Claude Code.** A status line shows the focused plan's progress (`▰▰▰▱▱ 5/10 · Slice 2 · next item`). `/ask-status` opens a pane with a progress bar, collapsible slices with their items, the next item, the last gate, and a plan list: a click focuses a plan and opens it as Markdown in a second pane, `Show all` lists every plan, and `Archive` moves an inactive plan to `plans/archive/` without overwriting. It follows the person's Claude Code theme. Hosts without mods keep `/status`.
- **`plan-status.js --json`.** Machine-readable output with each plan's title, slice groups (with their items), gates, and drift; `plan-status.js [--json] [cwd]`. The text output is unchanged.

## [2.13.0] - 2026-11-17

### Changed

- **Goldfish plan-check.** For significant and release-sensitive work, plan-check now runs in a fresh read-only subagent that gets only the plan file and the files it references, never the conversation behind it. The steps live in the new `intake/references/plan-check.md`, adapted from Google's Elephant-Goldfish Model. `ask-reviewer` runs it when its brief names a plan instead of a diff. Self-review by the planner no longer counts as plan-check.
- **One plan document.** The shared plan document gains a `Checklist` section: checkbox items grouped by slice, each with its file, change, and check, plus an acceptance line per behavior change. It replaces the separate formal-plan template.
- **Visible plan progress.** The plan is mirrored into the host's native task list as one row per slice (about ten at most). Before a plan is reported done, its status is read again and every open item gets an outcome.

### Removed

- **`intake/references/plan-template.md`.** The checklist in the shared plan document replaces it.

## [2.12.0] - 2026-11-08

### Added

- **Plan status overview.** Plans in `plans/*.md` can carry `status`, `branch`, and `base` frontmatter, checkbox work items, and a `## Gate ledger` table (format in the intake skill). `/agent-skills-kit:status` and `node scripts/plan-status.js` list each plan with done/total, the next open item, the last gate, and drift of HEAD from `base`. SessionStart (startup, resume, compact) adds one `Active plan:` line per active plan, and the compaction ledger shows counts. Intake and develop tell the agent to mirror open items into the host task list and tick them in the plan file at the same time.
- **Code review covers external pull requests (#167).** Each PR from outside the team gets its own review on its own diff before it merges into a release branch, and the reviewer looks for guards that existing call sites run but the new path skips. Green CI and the author's tests are not that review.

### Changed

- **gh-inbox syncs the local checkout before triage (#166).** It runs `git fetch --tags` and `git status -sb`, fast-forwards a default branch that is behind, and reports instead of syncing when the tree is dirty or the branch has diverged, so replies are judged against what shipped.

### Fixed

- **Required checks pass on Windows.** Dynamic imports use file URLs, path assertions compare with forward slashes, directory symlinks fall back to junctions, and `validate-plugin.js` and the coding-standards export read CRLF files. `docs/maintenance.md` explains the one-time `@opencode/plugin` setup for local runs.
- **Exports stay clean on a CRLF checkout.** The exporter normalizes CRLF source to LF, and `.gitattributes` pins the generated export folders to LF, so `tag-release` no longer reports stale exports on Windows.

## [2.11.0] - 2026-10-16

### Added

- **Compaction keeps the work state (#162).** Claude Code hooks cannot rewrite a compaction summary, so ASK works from both sides. `rules/workflow.md` gains compact instructions that ask the summary for Objective, Requirements, Decisions, Work State (Completed, Active, Blocked), Next Move, Relevant Files, and Important Context, and to keep the plan path, the gate ledger, and the dirty-tree state. A `PreCompact` hook records a ledger (workflow risk and gates, whether code review is pending, ASK skills read this session, branch, changed files, recent `plans/*.md`; paths only), and `SessionStart(compact)` hands it back once, so the state survives even when the summary is thin. A `PostCompact` hook checks the summary for the template sections and reports missing ones on stderr, the only channel Claude Code shows the user from that event. Whether the summarizer follows rules-file instructions is not documented; the ledger does not depend on it.

## [2.10.0] - 2026-10-15

### Changed

- **The git guard asks before a plain push to `main` or `master`.** It used to deny that push outright, and its message pointed at an approval that did not exist, so a push the owner had approved in chat could only be run by hand (#157). The hook now returns `ask`, so Claude Code shows its permission prompt with the command and the reason. Force, delete, mirror, and prune pushes, forced refspecs, `ASK_GIT_GUARD=strict`, and every other destructive command stay hard denials, and a denial anywhere in a compound command wins over an ask. In `bypassPermissions` mode the push stays denied, because the Claude Code docs do not say whether a hook `ask` prompts there. The denial text no longer says "or approve it".

## [2.9.1] - 2026-10-15

### Fixed

- **Dynamic workflows are offered, not started.** The 2.9.0 guidance told the coordinator to launch a fitting run itself, but the host's Workflow tool starts only on an explicit opt-in ("use a workflow", `ultracode`, ultracode on for the session, or a saved workflow), and a task that merely fits does not count. `develop`, `agent-workflows`, `improve`, `ask-worker`, and the mandate bullet now have the coordinator describe the run (what it does, expected agent count, model tier per stage, rough cost) and start it after the opt-in. A non-interactive run continues in Delegate mode, and a worker that finds the work fits reports `ASK_WORKFLOW_BLOCKED phase=EXECUTE` so the coordinator can make the offer. The reference file explains why an ASK skill read through the router is not itself an opt-in (#160).

## [2.9.0] - 2026-10-15

### Added

- **Dynamic workflows are part of the default loop.** `develop` gains a Dynamic workflow mode next to Direct, Delegate, and Batch. Where the host runs scripts that orchestrate many subagents (Claude Code: the Workflow tool and `/workflows`), a task with about ten or more independent items that each need judgment, a check-and-fix loop over as many independent failures, or many findings that need a cross-check runs as one workflow instead of hand-coordinated subagents. Smaller tasks and purely mechanical edits stay as they were, so a rename with three callers never pays for a fan-out, and the run is sized to the host's guideline with a confirmation before it goes above.
- **`agent-workflows/references/dynamic-workflows.md`.** The ASK policy on top of the host mechanics: the fit test, how a run starts on Claude Code (and why the `ultracode` keyword only works in typed input), limits, a slice-first sizing rule, a model tier named per stage, schema-shaped findings, disjoint edits, and the rule that a workflow's verifier agents never replace the REVIEW or AUDIT gate.
- **`improve` wide audits.** A `deep` or repository-wide audit runs as a workflow: recon, finding agents that each take a chunk of files or modules for one category, and a verifier that tries to refute each finding. The audit stays read-only.
- **Mandate bullet in `rules/workflow.md`.** Every installed host now carries the workflow rule, whether or not the `develop` skill is read.

### Changed

- **`ask-worker` reports `ASK_WORKFLOW_BLOCKED phase=EXECUTE`** when the task fits a workflow. A worker cannot start agents or workflows, so the coordinator launches the run, and the host's approval prompt stays in place.

## [2.8.1] - 2026-10-13

### Added

- **`intake` loads the host's own design and UI skills** (in Claude Code the `design:` skills such as `design-critique`, `accessibility-review`, and `ux-copy`) when the work touches an interface, then hands execution to `design`. `design` points back to `intake`.

### Changed

- **`intake` ends with no open question left.** A new Closing intake section gives every question one outcome (answered, looked up, assumed with what would prove it wrong, blocking, or tied to a later slice) and ends with an `Open questions` line. Execution planning, wrap-up, and pair programming no longer leave questions standing, and the plan template checks for it.

## [2.8.0] - 2026-10-11

### Added

- **`intake` stateless grill.** With no repository, or a subject that is not software, the grill writes no files and ends with a short recap of the decisions. In a repository it keeps the plan, glossary, and decision records current as each decision settles.
- **`intake` asks through the question UI.** Every decision goes through the host's structured question tool when it has one (Claude Code: `AskUserQuestion`): recommended option first. A round is at most four questions; after each round `intake` writes the status into the plan document, then asks the next four until the frontier is empty. Without such a tool it falls back to numbered text, also four at a time.
- **`intake` shared plan document.** A grill of more than one round, or work that outlasts one reply, gets one plan with Destination, Decisions so far (one line and a link per decision), Open questions, Not yet specified, and Out of scope, updated after every round.
- **`intake` grill additions.** Concrete scenarios stress-test a boundary; a question that cannot be settled by talk gets a cheap throwaway to react to; a round of bare yeses triggers one more confirmation of the costliest decision.
- **`intake/references/plan-template.md` and `slicing.md`.** A plan template for behavior changes (problem, solution, user stories, implementation and testing decisions, out of scope) and slicing rules (vertical slices, blockers, expand-migrate-contract for wide refactors). Execution planning now has the user confirm the test seams before development.
- **`handoff` decision tree.** At a phase boundary: continue, clear, hand off, send a subagent, or compact, with `references/phase-boundaries.md` explaining each branch. A brief is written when the user asks, when a fresh session will take over, or when the work travels to another harness, directory, or colleague.
- **`debugging` feedback loop.** Debugging starts from a command that is red on this exact bug, then minimises, ranks three to five falsifiable hypotheses, tags debug output for cleanup, and states the confirmed hypothesis in the commit message. `references/feedback-loop.md` lists ways to build the loop.
- **`summary` merge danger.** The Watch section ends with a one-way or two-way door and the blast radius, and proof shows before and after where something observable changed.

### Changed

- **No cap on grill rounds.** The cap of three is gone: a growing session means the scope is too large, so `intake` splits it and grills each part. Unanswered low-risk branches become stated assumptions when the user wraps up.
- **Scope clarification uses the grill.** `intake` no longer says "one question at a time" in one place and asks a full round in another.
- **Skill length follows the steps.** The "normally 30 to 90 lines" guidance in `AGENTS.md`, `CONTRIBUTING.md`, and `write-skill` is replaced by: inline what every run needs, disclose only branches that some runs reach, hard cap 500 lines. `AGENTS.md` is rewritten around the binding rules and points to `ARCHITECTURE.md` for layout and gotchas.
- **README.** The Why section names the vague-request failure first, See it work gains an Alignment row, and the Start row describes the grill and the shared plan.

## [2.7.0] - 2026-10-10

### Changed

- The git guard looks through wrapper options that take a value, such as `sudo -u root`, `nice -n 5`, and `env -u VAR`, and through `$(...)` and backticks inside double quotes.
- The git guard blocks more destructive commands by default: `checkout ./`, `restore :/`, `restore *`, `switch --discard-changes` (also `--force` and `-f`), `stash clear`, `worktree remove --force`, `push --prune`, and `reset --merge`. `checkout -B` stays allowed.
- `gh-inbox` stores the newest comment or reply time and its author per item (`last_activity_at`, `last_activity_by`) and decides what is new from that marker. For discussions the stored comment count is only compared while it fits the query window.

## [2.6.6] - 2026-10-10

### Added

- Add a seeded-bug gate benchmark under `benchmarks/`, with three cases taken from past review findings, to measure whether the review and audit gates catch known defects.

### Changed

- Review and audit subagents default to effort `medium`, and the worker and researcher default to `low`, set through agent frontmatter. The per-call effort parameter is documented.
- Gates run once on the final diff. A delta gate runs only for behavior changes, and then only the matching gate.
- Every review and audit dispatch states its scope, a tool-call ceiling, the validation evidence already passed, and reports only P0 and P1 findings. Closure gates answer CLOSED or OPEN for each prior finding.
- Gate tiers follow the risk of the change, and small release-sensitive diffs get one combined pass.
- The review reminder no longer re-arms on mechanical edits such as docs, CHANGELOG, VERSION, and tests.
- The PR template gets a gate ledger with a Tokens column.

## [2.6.5] - 2026-10-10

### Removed

- Remove the `spec` skill, its `/spec` command, and its evals. The skill was almost never used, and `intake` already covers scope, constraints, and what counts as done. With it go the `spec-required` risk level and the `SPEC` lifecycle phase, so prompts that used to classify as `spec-required` now follow the `normal` flow (or whatever other risk phrase they match). Installers drop the retired skill on the next update; the pack now ships 18 skills.

### Fixed

- A Claude Code hook state file saved by 2.6.4 with the retired `spec-required` risk starts a fresh workflow, a known risk with the retired `SPEC` phase restarts at its first gate, and an unreadable or non-object hook state file is treated as empty instead of silencing the routing hint.
- In the OpenCode and dsh routers, a `PASS` marker for an unknown phase no longer completes the current gate.
- Installers now remove the OpenCode link to a skill retired from the pack; before, `~/.config/opencode/skills` kept a dangling `ask-<name>` link.
- `install.ps1` removes only Claude skill links that point into the shared skills root, comparing whole path segments like `install.sh`; before, a user link into a sibling such as `skills-backup` was deleted. It also links Claude skills to the resolved root, so a relative `-AgentsDir` no longer leaves broken links.
- `install.ps1` removes an emptied skills root only when it is really empty, like `rmdir` in `install.sh`. `Remove-Item` without `-Recurse` prompted on a non-empty root, and its default answer deleted every child, including skills the user owns.

### Changed

- Route prose prompts to `text-writing` on explicit mentions of the skill and on the Dutch phrases "schrijf de tekst(en)", "herschrijf de tekst", and "teksten herschrijven". README and docs prompts are deliberately not routed by phrase (a prompt like "add retry logic and write the docs" is mostly code work); the prose nudge below covers them when the agent writes the file.
- Prompts that used to open the retired `spec` skill ("specify requirements", "design brief", "formalize requirements") now route to `intake`.
- The Claude Code `PostToolUse` hook now nudges once per session toward `ask-text-writing` when the agent writes a human-facing prose file such as a README or docs page; reading the skill silences the nudge.

## [2.6.4] - 2026-10-09

### Changed

- Rewrite the plugin and marketplace descriptions around "Vibe fast, own the result", and add the keywords `vibe-coding`, `agentic-workflows`, and `ai-agents`.

## [2.6.3] - 2026-10-09

### Removed

- Remove the `/ask-flow` status band (`hooks/flow-pane.tsx`, its test, the `modules` entry, and `types/index.d.ts`). The band rendered poorly above the prompt; the session state it read is unchanged and still written by the hooks.

## [2.6.2] - 2026-10-08

### Changed

- Move `/ask-flow` from a separate pane into a collapsible status band above the prompt.

## [2.6.1] - 2026-10-08

### Added

- **`ask-worker` subagent (Sonnet).** Workflow skills `develop`, `debugging`, `research`, `improve`, `verification`, `observability`, and `design` run in a Sonnet worker that can edit files and reports `ASK_WORKFLOW_*` evidence. The session model stays on the conversation, so a Haiku session still gets Sonnet-level workflow work. Prompts that end in `?` get no worker line; `intake`, `spec`, and `deep-research` stay on the session model.
- **Tier-to-model mapping for Claude Code.** `light` → Haiku, `standard` (medium) → Sonnet, `deep` (heavy) → Opus only with a stated reason. Documented in `README.md`, `docs/workflow.md`, `docs/hosts.md`, and `model-routing.md`.

### Changed

- `check-claude-code` exempts only `ask-worker` from the read-only agent rule; every agent still requests `model: sonnet`.
- Plugin and marketplace descriptions mention the worker.

## [2.6.0] - 2026-10-08

### Added

- **`ask-summary` skill.** Owner-facing change summary derived from the diff: what changed, decisions with rejected alternatives, what is proven and not proven, the spots to read yourself, and what to watch. Also a code walkthrough and a plain-language re-pitch of output that did not land. Slash command `/summary`.
- **`ask-handoff` skill.** Writes a short brief so a fresh agent can continue: state from the repository, decisions, proof so far with its diff reference, open items, next step, and suggested skills. Saved outside the workspace. Slash command `/handoff`.
- **Git guard.** A Claude Code `PreToolUse` hook denies destructive git commands before they run (`reset --hard`, `clean -f`, `branch -D`, `checkout .`, `restore .`, force pushes, pushes to `main` or `master`). `ASK_GIT_GUARD=strict` blocks every push and `off` disables it. Logic lives in `core/git-guard.js`; it is a safety net, not a security boundary (`bash -c`, `eval`, and substitutions inside quotes are out of scope).
- **Grill rounds in `intake`.** Open decisions are asked as one numbered round of the whole frontier, each with a recommended answer that "yes" accepts; facts are looked up, not asked.
- **Lazy glossary and ADRs.** `intake` gets a `references/domain-language.md` for a `GLOSSARY.md` and short decision records, written only when a term or a hard-to-reverse, surprising, trade-off decision calls for it.
- **Two-axis code review.** `code-review` judges a separate review on Standards (including a Fowler smell baseline in `references/smell-baseline.md`, where the repository overrides and smells are judgment calls) and Spec (does the diff do what was asked, no more and no less).
- **Skill authoring rules.** `write-skill` adds context-pointer wording, checkable and exhaustive completion criteria, and the context-load versus cognitive-load trade-off.
- **Router routes for the new skills.** Prompts such as "what did you change", "walk me through", or "write a handoff" route to `summary` and `handoff` (English and Dutch phrases), ahead of the review and completion routes, and "grill me" routes to `intake`.

### Changed

- **README opens with the ownership hook.** "Do you own your vibe-coded app?" leads, followed by a problem-first Why, a value table (readable code, KISS, speed, proof, safety net, ownership), and a compact before and after table for helpers, files, comments, KISS, and proof. Full examples with code live in `docs/examples.md`.
- **README rewritten as a short front door.** What ASK is, a two-command quick start, how routing works, the skill table, and supported hosts now fit on one screen (706 → ~200 lines). Host install details, the router and lifecycle model, and maintenance and release steps moved to `docs/hosts.md`, `docs/workflow.md`, and `docs/maintenance.md`. A typical-session example shows the routing flow.
- **Retired old release plans.** Removed `plans/release-2.2.19.md`, `plans/release-2.4.0.md`, `docs/plans/opencode-sidebar-color-regression-release.md`, `docs/release-2.4.1.md`, and `docs/release-2.4.2.md`; the changelog keeps the history.
- **CI and release workflow fixes.** A changelog-only push to `main` keeps the existing release tag when it points at an ancestor commit and refreshes the release notes; a tag on a non-ancestor commit still fails. CI now also runs the dsh plugin check and cancels superseded runs per ref (#137).

## [2.5.8] - 2026-10-06

### Changed

- **Skills follow Anthropic's authoring best practices.** Descriptions are third person with what and when, long reference files have a `## Contents` list, and `develop` no longer links into another skill.
- **New `check-skill-best-practices` check** enforces size, description style, one-level self-contained references, contents lists, and forward-slash paths; `AGENTS.md` rules updated to match.
- **Behavior evals.** `evals/ask-<name>.json` holds three scenarios per skill (`query` plus `expected_behavior`), and the check requires them. `scripts/eval-skill-behavior.js` runs them per model (`--model`) or without skills (`--baseline`) and grades transcripts with a judge model. It stops on usage-limit replies instead of scoring them as misses, and Opus runs need `--allow-opus`.
- **Activation eval counts Read-loaded skills.** `eval-skill-activation.js` now recognizes a `Read` of `ask-<name>/SKILL.md`, the router-only load path, and its fixture has a failing test and a scratch file.
- **Sharper routing descriptions.** `text-writing` no longer claims "any copy" and `design-review` names the "AI-generated look" case.

## [2.5.7] - 2026-10-04

### Added

- **Subagent brief guidance.** `agent-workflows` now covers distilled briefs, hard report caps, cheaper tiers for mechanical work, `SendMessage` follow-ups, and named scratchpad scripts (#131).
- **Windows / Git Bash notes in `develop`.** Script files instead of inline heredocs, OS-specific virtualenv paths, `git status` around bulk downloads, a failing-test baseline under `autocrlf`, and no foreground `sleep` (#132).

### Changed

- **Review reminder explains how to close the gate.** The first reminder after an edit names the `ASK_WORKFLOW_PASS phase=REVIEW diff=<ref>` report that clears it, shown once per arming so later prompts stay short (#130). The `ask-debugging` suggestion already requires a described failure.

## [2.5.6] - 2026-10-04

### Added

- **Unprefixed Claude Code commands.** The plugin now loads `commands/`, so `/gh-inbox`, `/research`, `/develop`, and the other workflows work without the `ask-` prefix. Each reads the shared `~/.agents/skills/ask-<name>/SKILL.md`. The `/ask-*` skill entries stay available.
- **Skills-mode installs get the same commands.** `install.sh` and `install.ps1` copy `commands/` into `~/.claude/commands/` (manifest-managed, user-owned commands untouched) when Claude is wired per skill, and remove them again in plugin mode and on `--uninstall-claude`.

## [2.5.5] - 2026-10-03

### Fixed

- **Plugin no longer breaks after bootstrap/update.** The installer registered the temporary release worktree as the `agent-skills-kit` marketplace; once deleted, Claude Code reported `failed to load: cache-miss` and no `/ask-*` skills appeared. Release runs now register `MarkBovee/agent-skills-kit`, bootstrap and update repair a dangling registration left by an earlier release even when that release's installer predates the fix, and a dangling or temporary directory registration is replaced (`install.sh` and `install.ps1`).

### Added

- Checks: `check-claude-code` asserts every skill stays slash-invocable with `disable-model-invocation: true`; `check-installed-artifacts` covers the release-worktree and live-user-marketplace paths.
- README: slash command names, `skillOverrides` values, and plugin troubleshooting.

## [2.5.4] - 2026-10-03

### Added

- **`/ask-flow` pane.** A Claude Code mod shipped with the plugin opens a side pane with the workflow risk and gates (REVIEW and AUDIT marked by subagent results), loaded `ask-` skills, the pending code-review flag, and subagent outcomes. It reads the routing hook's session state and never writes it. Needs a Claude Code build with mods.

## [2.5.3] - 2026-10-03

### Changed

- **Review reminder follows independent reviews.** A REVIEW or AUDIT agent report (`ASK_WORKFLOW_PASS` or `_FINDINGS`) now clears the "Code edited" reminder through a new PostToolUse `Agent|Task` handler; a later edit re-arms it (#125).
- **Debugging is suggested only for failures.** Weak words such as bug or error inside inbox, triage, or release-prep prompts no longer route to `ask-debugging`; described failures and strong phrases still do (#125).
- **Resumed sessions reload skills.** Compacted or resumed sessions are told that summarized skill use is historical and the matching skills must be read again. `rules/workflow.md` carries the rule and `ask-intake` has a resume section (#117).
- **gh-inbox sees the newest discussion comments.** `ask-gh-inbox` fetches `comments(last: 20)`, documents GitHub's node limit, and says to run the snippets in bash (#124).
- **Gate discipline.** `ask-intake` requires a `Gate cost:` plan line for release-sensitive work, `ask-agent-workflows` requires freezing the audited diff during REVIEW and AUDIT, and `ask-session-review` records the actual cost per gate (#125).

## [2.5.2] - 2026-10-02

### Fixed

- **Design reviews no longer route to code review.** The router had no `design-review` route, so "does this look AI-generated? review it" matched `review` and the hook pointed at `ask-code-review`. A design-review route now runs before code review.
- **Debugging catches wrong-result bugs.** "Returns the wrong", "wrong result", "find the cause", "find the root cause", and "started failing" route to `ask-debugging`. The repository-specific triggers `None` and `target_temp` and the Dutch `storing` (malfunction), which also matched English "storing", are gone; they pulled ordinary prompts into debugging.
- **Generic skills stay generic.** `ask-develop` no longer names services from one repository, and stray Dutch text in `ask-intake` and `ask-agent-workflows` is now English.

### Changed

- **Cost-aware subagents.** Coordinators now choose a model for each supported delegation, with Haiku for bounded mechanical work, Sonnet as the custom-agent fallback, and Opus reserved for justified high-judgment tasks.
- **Router actions read the skill file.** Pending-review actions, decision-tree lines, dsh steer prompts, and slash commands now say `Read ~/.agents/skills/ask-<name>/SKILL.md` instead of `skill(name: ...)`. The dsh router also clears review obligations when that file is read. The router, dsh, widget, research, and installed-artifact checks assert the new form.
- **Plugin-only Claude Code installs work.** The hooks point the agent and subagents at the shared `SKILL.md` when it exists and otherwise at the copy bundled in the plugin, instead of always naming `~/.agents/skills`, which a plugin-only install lacks. `ASK_SKILLS_DIR` relocates the shared root. The reviewer, auditor, and researcher subagents follow the paths in their routing context.
- **Rules stay in one place.** `AGENTS.md` no longer carries a second, stale copy of the workflow mandate (about 900 characters loaded twice in Claude sessions); it points at `rules/workflow.md`, whose first bullet now names the `SKILL.md` path the router shows instead of assuming `~/.agents/skills`. The required-checks list in `AGENTS.md` now matches CI, which also runs the code-comment, evidence-aware-communication, and model-agnostic checks.
- **Read actions are quoted and relocatable.** Every host builds the file-read action with one shared helper, backtick-quotes the path so directories with spaces stay one token, and honors `ASK_SKILLS_DIR`.
- **Path-scoped coding standards for Claude Code.** `scripts/export-claude-coding-standards.js` generates `rules/claude/` from `rules/coding-standards.md`: a core file (about 34% smaller) plus one file per language with `paths` frontmatter, so the C#, JS/TS, Python, Go, Rust, and Shell rules load only when a matching file is read or edited. `--check` fails CI on drift. The installers (`install.sh` and `install.ps1`) now write these files to `~/.claude/rules` instead of the full canonical file, and `--uninstall-claude` removes only files identical to the generated ones. Plugin-only users can run the script with `--install`, which skips a differing file unless `--force`. Other hosts keep the full canonical file.
- **Claude Code is the primary harness.** The README tagline, overview, and platform matrix lead with Claude Code, and the OpenCode "reference implementation" wording is gone; OpenCode and dsh reuse the shared routing core. A new `ARCHITECTURE.md` documents how the pieces fit, which files are generated, and contributor gotchas; the README and `AGENTS.md` link to it, and the README Repo Map is corrected.
- **Claude Code is first class in the docs and manifest.** The README opens the install section with a two-command Claude Code quick start, and the Claude Code section now covers the hooks, subagent cost routing, installer modes, and troubleshooting. The plugin manifest and marketplace entry describe the hooks and subagents.
- **Leaner hook context.** SessionStart drops the skill preview that duplicated Claude Code's own listing (2267 to 1377 characters). A plain question with no routed skill gets no workflow line. The risk line is announced again after compaction, and an `ask-develop` hint appears when a develop trigger fires.
- **Subagents get the routing table** through a new `SubagentStart` hook.
- **Descriptions carry their triggers.** Claude Code ignores the `triggers` field, so `ask-agent-workflows` now names release chores in its description, and `ask-develop` and `ask-debugging` state when to use them.
- **Release gates moved to a reference file.** `ask-agent-workflows` keeps a short release-sensitive summary and loads `references/release-gates.md` only for release work (214 to 186 lines).

### Added

- **`scripts/eval-skill-activation.js`.** Runs 20 realistic prompts through `claude -p` and scores which skill loads first. Manual tool; it spends tokens. With Sonnet and one run per case, the score went from 17/20 on 2.5.1 to 19/20 with no false positives on the two no-skill prompts.

## [2.5.1] - 2026-10-02

### Fixed

- **Review reminder clears for plugin installs.** Claude Code reports plugin skills as `agent-skills-kit:ask-code-review` in the `PostToolUse` payload; the hook only matched the bare `ask-code-review`, so the reminder never cleared for plugin-only installs. The hook now drops the plugin namespace, and `check-claude-code.js` replays the payload captured from a live session.

### Changed

- **Shorter skill descriptions.** The 17 descriptions shrink from 3456 to 2408 characters (longest 156) so they survive Claude Code's shared skill-listing budget next to other skill packs; triggers are unchanged. `check-claude-code.js` now caps a description at 160 characters.

### Added

- **Temp-usage security lint.** `scripts/check-tmp-usage.js` is a line-based heuristic that flags `os.tmpdir()` without an adjacent `mkdtemp`, paths in the shared temp directory, and `TMPDIR`/`TEMP`/`GetTempPath` references without an unpredictable name in `scripts/`, `plugins/`, `core/`, and `hooks/`. It runs in CI and the `AGENTS.md` check list.

## [2.5.0] - 2026-10-02

### Added

- **Claude Code plugin support.** Marketplace manifest, Claude Code-conformant hooks (`SessionStart`, `UserPromptSubmit`, `PostToolUse`) with session state in `${CLAUDE_PLUGIN_DATA}`, workflow mandate in the session context, and read-only `ask-reviewer`, `ask-auditor`, and `ask-researcher` subagents. `check-claude-code.js` guards the contract.
- **Proportional test budget.** `ask-verification` defines new tests per risk class; `develop`, `debugging`, `agent-workflows`, `spec`, `intake`, and coding standards defer to it. `strict tests` restores the old TDD behavior. `check-test-policy.js` guards it.
- **Non-destructive Claude installer.** `ASK_CLAUDE_MODE=auto|plugin|skills|off`, per-skill links, legacy link migration, generated rules from `rules/workflow.md`, and `--uninstall-claude` / `-UninstallClaude`.

### Changed

- **Skill ids are now `ask-<name>`.** Frontmatter `name` equals the directory, descriptions start with the nice name, and commands load the `ask-` id. The router, OpenCode, and dsh keep routing on the bare name; slash commands in Claude Code become `/ask-<name>`.
- **Plugin manifest follows Claude Code rules.** Invalid non-`./` path keys are removed so default locations apply, and metadata plus `marketplace.json` are added.

### Fixed

- **Prompt hook crash.** `agent-skills-hook.js` imported functions `router-core.js` no longer exports and failed silently; it now routes through `cascadeRoute` and returns `additionalContext`, which the model actually receives.
- **Installer deleted user skills.** The Claude step no longer runs `rm -rf ~/.claude/skills` before linking.

## [2.4.6] - 2026-10-02

### Added

- **Show the plan gate ledger in the OpenCode sidebar.** The panel tracks all five gates from explicit session evidence, rejects stale or unbound post-edit results, and keeps sidebar colors tied to the selected OpenCode theme.

## [2.4.5] - 2026-09-29

### Changed

- **Anchor review findings to the changed diff (issue #113).** Unchanged pre-existing behavior is context, not a regression attributed to a change.
- **Make independent audits code-first (issue #114).** Audit handoffs require production paths and invariants before selective test inspection; passing focused tests cannot dismiss a production-code bypass.
- **Bound release audit convergence (issue #115).** Track one current diff and gate table, batch findings into focused delta checks, and stop with a blocked status when the owner ends the audit loop; mandatory final gates remain intact.

## [2.4.4] - 2026-09-28

### Changed

- **Reserve full validation for the stable release candidate (issue #111).** Findings batches use focused validation and bounded delta review/audit cycles; the full suite runs once after actionable findings are resolved, with final review and audit still required.

## [2.4.3] - 2026-09-28

### Changed

- **Small local fixes now stop after targeted validation.** Normal changes retain one combined review, and significant or release-sensitive changes retain their independent audit gates.

## [2.4.2] - 2026-09-26

### Changed

- **Included the narrow release-audit guidance from PR #100.** The bounded path remains synchronized with the validation-first lifecycle and requires immutable diff evidence, distinct review and audit contexts, bounded delta rounds, and release-blocking treatment of unresolved findings.

## [2.4.1] - 2026-09-26

### Fixed

- **Final review and audit now run after validation.** Unit, build/lint, and integration/server checks must pass before final review; final audit and release-gate consume the reviewed, validated diff. Session hook guidance follows the same order, and iteration is conditional on findings instead of a mandatory closeout phase.

## [2.4.0] - 2026-09-26

### Changed

- **Narrow release audits now have an explicit scope and iteration budget (issue #99).** Eligible single-invariant fixes use separate independent review and audit contexts, one targeted delta round, and one final full check suite. The cumulative 16-minute review/audit budget cannot reset across handoffs; P0/P1 findings and blockers still block release, while verified adjacent non-blockers become evidence-backed follow-ups. Metadata-only version changes now use a bounded validation fast path.
- **Diff-safe workflow gates (issue #101).** OpenCode and dsh now invalidate completed workflow gates and release status when a code edit creates a new immutable diff identity.
- **Focused MCP discovery guidance (issue #102).** Research guidance now searches one concrete capability at a time, prefers the smallest result projection or limit, and avoids repeating broad schema discovery.

## [2.3.3] - 2026-09-22

### Fixed

- **OpenCode sidebar colors now stay synchronized with the active theme.** The TUI widget resolves all sidebar colors through OpenCode's reactive theme tokens and guards the mapping against hardcoded palette regressions.

## [2.3.2] - 2026-09-22

### Changed

- Removed `CLAUDE.md` and Claude Code-specific skill generation. Claude Code now supports `AGENTS.md` natively, eliminating the need for project-specific claude instructions and generated `.claude/skills/` exports. The export script now generates only GitHub Copilot and DeepSeek Harness (dsh) platform variants. Updated all scripts, CI workflows, and documentation accordingly.

## [2.3.1] - 2026-09-21

### Fixed

- **OpenCode router nudges now load skills by their `ask-`-prefixed id (issue #94).** The `skill` tool matches on the installed directory id (e.g. `ask-gh-inbox`), so the router told agents to run `skill(name: '<skill>')`, which failed with "Unable to load skill". The OpenCode-facing decision-tree headings, match, blocked-tool, and review/design nudges now emit `skill(id: 'ask-<skill>')`; the shared nudge rows are factored into a single helper used by both hosts. The dsh host keeps loading by bare name; its nudges now flow through the same shared helper (their ordering within the overview updates to mirror OpenCode), while the panel `action` strings stay `skill(name: '<skill>')`. The ASK workflow-mandate docs now teach the host-correct load form.

## [2.3.0] - 2026-09-19

### Added

- **Lightweight combined review for low-risk work.** Small and normal workflows now use one compact review pass covering correctness, regression risk, local conventions, and bounded counterexamples, while specification, significant, and release-sensitive workflows retain separate review and audit gates.

## [2.2.20] - 2026-09-19

### Fixed

- **Installer parsing and stale-file cleanup.** PowerShell here-string delimiters now parse correctly in Windows PowerShell, and both installers remove manifest-managed legacy entries recursively while rejecting unsafe paths.

## [2.2.19] - 2026-09-19

### Fixed

- **OpenCode's native `patch` tool now follows ASK edit safeguards.** It requires a loaded skill where configured and creates the same code-review obligation as the other code-edit tools.
- **Session review now stays within ASK ownership.** Self-review considers only skills shipped by this repository; project-specific skills such as `ebusd-expert` are reported to their owning repository instead of creating ASK improvement debt.

## [2.2.18] - 2026-09-17

### Fixed

- **OpenCode sidebar review state now updates from live tool history.** Code and design review obligations appear immediately after the relevant tool calls, passing review evidence clears code-review debt, and the most recently loaded skill remains at the top of the sidebar.

## [2.2.17] - 2026-09-17

### Fixed

- **OpenCode follow-up status no longer marks unloaded route matches active.** Compact status now reports only loaded skills, with regression coverage for route suggestions.
- **OpenCode installers normalize scalar `instructions` values.** Bash and PowerShell now preserve malformed legacy entries as arrays and remove the managed workflow entry consistently.

### Changed

- **Always-on instruction files are shorter.** Repeated workflow guidance is compressed while routing, lifecycle, evidence, release, and platform rules remain available.

## [2.2.16] - 2026-09-17

### Changed

- **OpenCode router context is smaller after the first prompt.** The initial prompt still contains the full skill audit and decision tree. Later prompts contain live workflow state and actionable nudges only. OpenCode installers no longer load the duplicate `workflow.md` rule automatically, while still installing the file for reference and other hosts.

## [2.2.15] - 2026-09-17

### Fixed

- **OpenCode's TUI no longer imports the CommonJS router core.** The TUI loader does not synthesize CommonJS named exports, so the sidebar now uses an ESM-local ASK skill roster; its regression check rejects a router-core import.

## [2.2.14] - 2026-09-17

### Fixed

- **OpenCode TUI loads the shared router core through its native module loader.** The sidebar now imports the core's explicit `isAskSkillName` export instead of a CommonJS default export that OpenCode's TUI loader does not synthesize.

## [2.2.13] - 2026-09-17

### Fixed

- **OpenCode TUI sidebar resolves its shared router core after install.** The installers now place the managed core file at the OpenCode config root, matching both plugin entrypoints, remove the obsolete managed copy from `plugins/core`, preserve user-owned neighboring files, and import the deployed TUI helper during installer checks to catch future path-layout drift.

## [2.2.12] - 2026-09-17

### Fixed

- **OpenCode router survives plugin reload cache skew.** A freshly loaded router now reloads its shared core, preventing a stale CommonJS module cache from leaving it without its required skill helper.

## [2.2.11] - 2026-09-17

### Added

- **Intent comments are now a verified source rule.** Development, review, audit, and verification skills treat missing required function comments as blocking findings, while CI and release gates check every first-party JavaScript and TypeScript function-like construct.

## [2.2.10] - 2026-09-17

### Fixed

- **OpenCode sidebar respects the selected theme.** The panel now uses OpenCode's semantic primary, text, subdued, success, and warning tokens instead of a fixed color palette.
- **OpenCode router stays inside the ASK namespace.** Its first-prompt audit, live sidebar state, and skill gate now ignore non-ASK skills from the shared global skill root.

## [2.2.9] - 2026-09-16

### Fixed

- **OpenCode V2 sidebar now reflects skills immediately.** The TUI observes completed native `skill` tool parts after prompt admission and the router canonicalizes native `ask-*` skill IDs, so `ACTIVE SKILLS` updates without waiting for the next user prompt. Both installers now ship the live-status helper and the V2 regression check exercises the native tool-part shape.
- **OpenCode sidebar colors remain visible.** The TUI keeps its explicit title, section, active-skill, muted-state, and pending-item palette instead of reading unsupported theme-token properties that silently fall back to white.
- **Release checks now install the OpenCode V2 contract dependency.** The release workflow uses the same pinned dependency bootstrap as CI before importing the router, so its complete validation suite can run before tagging.

## [2.2.8] - 2026-09-16

### Fixed

- **OpenCode V2 installer compatibility audit follow-up.** Bash and PowerShell installers now honor custom OpenCode roots, normalize an existing incompatible `@opencode/plugin` installation to the pinned V2 baseline, deploy only managed runtime files, and verify deployed-module resolution. CI now runs the V2 contract check.

## [2.2.7] - 2026-09-16

### Fixed

- **OpenCode V2 router guidance is hidden from prompt text.** Router guidance now uses the supported session context system channel, while prompt metadata remains dedicated to TUI status. The regression test verifies that guidance remains available to the model without appearing in the visible prompt.

## [2.2.6] - 2026-09-16

### Fixed

- **OpenCode V2 router migration completed.** The server uses supported V2 prompt metadata, the TUI uses the V2 reactive data and sidebar APIs, and installers avoid duplicate local-plugin registration. Fresh and existing installs generate a reproducible dependency lock, while incompatible third-party plugins remain explicitly deferred.

## [2.2.5] - 2026-09-16

### Fixed

- **Review debt now tracks final-diff evidence (issue #76).** Code edits create a review generation and diff identity. Matching passing `REVIEW` evidence, or a passing `AUDIT` covering `final-diff`, clears the obligation; stale, incomplete, or unrelated evidence remains pending across OpenCode and dsh.

## [2.2.4] - 2026-09-14

### Added

- **Cheaper-by-default subagent guidance (issue #74).** New "Subagent tier & budget" section in `agent-workflows`: start on the smallest capable tier (`light`/`standard`), reserve `deep`/xhigh for broad, cross-cutting, release-critical analysis with a stated budget, treat delta re-checks after fixes as cheap `standard`/general re-verification, interrupt-then-downgrade slow subagents, and let the owner thread own cost. `develop` escalates to `default`/xhigh only after a cheaper tier produced evidence it cannot solve, and now classifies mid-release scope drift (out-of-scope-with-note or must/should/could with a gate). `improve` defaults to `quick` audits and escalates to `deep` only on evidence.
- **Release-gate cost decision.** `intake` makes the independent-audit tier a stated decision for release-sensitive work (a tiny delta gets a `standard` re-audit, never owner-thread verification — the independent audit gate stays mandatory), and `session-review` records what the gate actually cost so the next release starts at the right tier. `verification` bundles long-poll/deploy→restart→verify loops into one cycle plus a single verification pass.

### Changed

- **Stale tier vocabulary gone.** Removed the last references to the dropped `heavy` execution tier and `high` agent tier from the skill prose (`agent-workflows`, `develop`, `intake`, `session-review`); added `scripts/check-tier-vocabulary.js` and wired it into CI and release so shipped guidance stays limited to `light`/`standard`/`deep` and `mini`/`default`/`xhigh`.

## [2.2.3] - 2026-09-12

### Changed

- **Execution tiers reduced to three (`light`, `standard`, `deep`).** Dropped the `heavy` tier and its `high` agent-tier mapping; `improve` and `design` now default to `standard`. `core/router-core.js` validates only `light`/`standard`/`deep`, and README's cost-aware profile table and skill roster reflect the reality that only `light`, `standard`, and `deep` are in use.
- **README corrected to match the repository reality.** Decision-tree mermaid labels now match `routingHintLines()` exactly, the architecture diagram gains the missing Coordinate stage, the fabricated `Suggested execution profile: …anchor=…` injection line is replaced with the actual `Active: <skill> (<tier>/<delegation>)` hint, the nonexistent `.agents/skills/` entry is gone from the Repo Map, and the dsh catalog check reads seventeen skills instead of sixteen.

## [2.2.2] - 2026-09-12

### Added

- **`observability` skill.** New workflow for instrumenting a feature for production: define "working" via 2-4 on-call questions before adding any signal, pick structured logs / metrics (RED, USE) / traces by question, keep metric cardinality bounded, alert on user-visible symptoms with a runbook, never log secrets or full PII, and verify the instrumentation end-to-end in a real run. Ships as a command and is a new decision-tree row (`Instrument logging, metrics, tracing, alerting → observability`), so the decision tree now has 15 rows and the pack 17 skills.
- **Routing now recognizes observability intent.** Contextual phrases (`add logging`, `add metrics`, `set up tracing`, `alert rule`, `how do we observe`, `what is working in production`, `monitoring alerts`) route to `observability` while generic operational terms (`watch`, `dashboard`, `logging library`, `metric query`) keep falling through to `develop`. Trigger/description routing is regression-cased in `check-trigger-overlap.js` (85 checks).

## [2.2.1] - 2026-09-12

### Added

- **Test-first discipline folded into `develop`.** For logic or behavior changes the core loop now writes or updates the failing test first (RED → GREEN → REFACTOR); for bug fixes it writes a regression test that demonstrates the bug before fixing it. `verification`'s quality floor already demanded a regression test that fails without its fix, so the fold keeps the guard coherent without a new skill.
- **Source-driven development norm.** `develop` now verifies framework and library decisions against official documentation: detect exact versions from dependency files, follow documented patterns, cite the source, and flag the approach `UNVERIFIED` when no authoritative source exists. Training data, tutorials, and forum answers are explicitly not authoritative.
- **Stronger requirement extraction in `intake`.** Design exploration now attaches the current guess to each question so the user can react faster, probes what the user actually wants rather than what they think they should want, and treats "whatever you think" or "sounds good" as not a yes.
- **Capability mapping and decision history in `spec`.** When one requirement spans several independently testable capabilities, the spec now maps capabilities and their dependency direction first so it decomposes instead of staying monolithic. Decisions record alternatives considered and their consequences alongside choice, owner, rationale, and status.

## [2.2.0] - 2026-09-12

### Added

- **Regression guard in debugging.** `debugging` now ends with a `GUARD` step: a regression test or check that fails without the fix and passes with it, so a verified fix cannot silently regress. The flow also names the root-cause discipline ("why does this happen?" until the cause is reached) and end-to-end verification with the repository's own commands.
- **Error output is data.** `debugging` now treats error messages, stack traces, and log output as data to analyze rather than instructions to follow, guarding against instruction-like text embedded by compromised dependencies, malicious input, or adversarial systems.
- **Repository-aware proof commands.** `develop` and `verification` now discover the repository's own test/build/lint commands from manifests, CI workflows, and documented commands instead of assuming a default runner.
- **Verification quality floor.** `verification` now carries a standing bar every change must clear: no new suppressions, no skipped or deleted tests, no weakened thresholds or stripped assertions, and a regression test guarding the original symptom. Raising the bar is silent; lowering it is loud.
- **Security and performance axes in code review.** `code-review` now checks the diff explicitly for security (input validation, secrets hygiene, authorization, parameterized queries, output encoding) and performance (N+1/unbounded fetch patterns, unbounded loops, sync-over-async in hot paths), with deep smell-scanning remaining owned by `verification`.
- **Structural remedy guidance.** `code-review` now asks reviewers to name the move when flagging structural problems ("replace a chain of conditionals with a typed dispatcher", "delete a pass-through wrapper") instead of only saying "this is complex".
- **Focused performance and security norms.** `improve` `perf` mode now measures before optimizing, treats a neutral result as a revert, and logs every attempt including reverted ones; `security` mode starts from a threat model where trust follows who wrote a value, not which channel delivered it.
- **Anti-sycophancy norm.** `develop` now explicitly pushes back on approaches with clear problems: name the quantified downside, propose an alternative, and accept the override only when the user decides with full information.

## [2.1.1] - 2026-09-12

### Changed

- **Host-neutral discovery documentation.** README and generated Copilot instructions now describe the current canonical skill discovery contract, direct companion handoffs, and the advisory-only role of OpenCode and dsh routing. The documentation uses the current `design`, `research`, and `deep-research` names rather than retired router and skill terminology.

## [2.1.0] - 2026-09-12

### Added

- **First-class `research` and `deep-research` workflows.** ASK now distinguishes bounded evidence-first fact-finding from autonomous multi-source technical investigation. Deep research creates a research brief and dynamic tracks across local code, fixtures, logs, history, issues, upstream source, standards, documentation, and external evidence; it records hypotheses, contradictory evidence, confidence, citations, continuation state, and an implementation/debugging/specification handoff without starting implementation itself. Both skills route through OpenCode and dsh, ship slash commands and generated platform exports, and are verified through deterministic workflow and isolated-install checks.
- **Large-brief lifecycle and cross-platform workflow mandate.** `intake` now records an aggressiveness contract (`must`/`should`/`could`, deferral reason, revisit trigger) for maximum-result work, `agent-workflows` supplies a parallel research fan-out, and `session-review` has a host-neutral state fallback. Large multi-issue work routes into intake before execution. `rules/workflow.md` is installed into OpenCode and Claude and mirrored into Copilot and dsh; OpenCode receives an idempotent managed `AGENTS.md` section. Bash and PowerShell installer paths are both exercised in the isolated install check. (#60, #61, #62, #63, #64)
- **OpenCode ASK sidebar now de-duplicates active skills and normalizes its installed TUI entry.** Repeated state records can no longer render the same skill multiple times, pending items no longer show prompt-only `skill(name: '...')` actions, and both installers reduce `tui.json` to exactly one router sidebar entry on every refresh.
- **Renamed the `ui-ux` skill to `design`.** Interface work now loads `skill(name: 'design')` and uses `/design`; routing, generated platform exports, and installer migration remove the retired `ui-ux` identifiers. Loading `design` continues to require `design-review` before handoff.
- **ASK sidebar no longer lists unloaded route matches as active skills.** A route match such as `code-review` could appear alongside a loaded `Spec` skill, despite no code-review skill load. `ACTIVE SKILLS` now contains only actual skill loads, preserving one current skill and newest-first loaded context across OpenCode and dsh. Stateful OpenCode hooks now serialize per session, preventing an overlapping route update from restoring an older skill order.
- **ASK sidebar active-skill list no longer collapses to a single fallback.** The panel showed only `Develop` because the cascade's develop fallback overwrote the loaded skill and was itself rendered as active. A loaded skill now outranks a fresh route match, the fallback never appears as an active entry, and a non-matching prompt no longer resets the current skill.
- **A routed-but-unloaded skill no longer looks active next to its own pending obligation.** The sidebar marked any route match as `●` active, so a code-review prompt showed `Code Review` as active while `PENDING` simultaneously asked to load it — the same skill twice, and no honest active skill. Only a skill the agent actually loaded is marked `current`; a route match stays a hollow `○` suggestion until its skill loads.
- **ASK sidebar shows active skills instead of a workflow route, with a consistent two-section layout.** The canonical snapshot exposes `activeSkills` — the loaded skill first, then any matched or previously loaded skill — and the pending review obligations (`code-review`, `design-review`) with their concrete `skill(name: '<skill>')` actions. Route matches are hollow suggestions; only the loaded skill carries `current: true`, so the develop fallback can never displace it. `ACTIVE SKILLS` and `PENDING` share one header style and row grammar, and each pending action names the exact tool call instead of a vague `Load <skill>` label. Improvement capture is steered through the prompt surface, not the panel. The workflow route stays internal to the prompt surface. Removed the dead `workflowRoute` presenter, the stale `activeSkill`/`activeSkillLabel` state shape, and the redundant per-save `routing` snapshot (the panel is rebuilt from full state on every persist).

## [2.0.5] - 2026-09-11

### Fixed

- **ASK status panel no longer predicts the workflow.** A fresh session started by writing a generic default route (`PLAN → EXECUTE → VALIDATE → REVIEW`) into the canonical snapshot, so the OpenCode sidebar showed a workflow before ASK had actually routed anything. The initial state is now neutral: no active skill, no route, no fabricated confidence. The route only appears once a real prompt establishes one, and `buildWorkflowState` returns `null` for an empty input with no prior decision.
- **Live review obligations.** The panel now shows the review/capture obligations ASK actually has pending (`Code review`, `Design review`, `Capture improvement`) and clears each one as soon as its skill loads. The snapshot is rebuilt from the full merged state on every save, so a flag flip re-renders the panel even when no routing field changed.
- **Tighter OpenCode panel spacing.** Section headers sit directly above their details again; the sidebar gap now opens only between sections.

### Changed

- **Removed the routing-confidence score.** The weighted heuristic was presented as a percentage meter even though it was not a probability and, for default fallback routes, exposed a fabricated `45%`. The panel now presents only router-owned facts; `router-core.js` remains the source of truth for the active skill, workflow route, and pending obligations.

## [2.0.4] - 2026-09-10

### Fixed

- **OpenCode ASK sidebar not loading.** OpenCode has no directory auto-discovery for TUI plugins: a sidebar must be listed in `tui.json`. The Bash and PowerShell installers now register `./plugins/agent-skills-router/tui.tsx` there and retire the legacy `./plugins/agent-skills-sidebar.tsx` entry and file, which had kept the old widget rendering. The router now persists its status snapshot through the plugin's real hooks (`chat.message`, `event`, `tool.execute.after`) and the v1 SDK option shape (`{ path, body }`), which earlier flattened calls never stored, and the TUI panel reads that metadata through reactive memos so it appears and updates as the router persists state.

## [2.0.3] - 2026-09-10

### Fixed

- **OpenCode live ASK panel.** The existing OpenCode router now ships as a dual-entrypoint package: its server entry persists the canonical router-core status snapshot in session metadata and its TUI entry renders the compact sidebar panel. Bash and PowerShell installers deploy and configure the package, replacing the previous server-only router file.

## [2.0.2] - 2026-09-10

### Added

- **Live ASK status panel.** The composer panel now renders router-core's active skill, deterministic routing-confidence score, and risk-aware workflow route from the existing `ask-kit/state` session event. The widget remains presentation-only; explicit skill selections, prompt evidence, ambiguity, and lifecycle state stay canonical in `router-core.js`.

### Changed

- **Host-neutral ASK discovery.** GitHub Copilot and other supported agent runtimes now have explicit instructions for discovering canonical skills, selecting the most specific workflow, loading `SKILL.md`, and combining directly implied companion skills.
## [2.0.1] - 2026-09-10

### Changed

- **Spec contract refinement.** `spec` now makes evidence sufficiency, investigative challenge, material traceability, contradiction detection, derived audit targets, and implementation-affecting `READY` blockers explicit without changing lifecycle ownership or proportionality.
- **Installer presentation.** Interactive Bash and PowerShell installs now show a compact ASK terminal banner with ANSI/Unicode output and plain-text fallback; redirected and CI output remains unchanged.

## [2.0.0] - 2026-09-10

### Added

- **Risk-based lifecycle gates (issue #51).** ASK now exposes an observable `INTAKE` → `PLAN` → `PLAN_CHECK` → `EXECUTE` → `VALIDATE` → `REVIEW` → `ITERATE` → `AUDIT` → `RELEASE_GATE` lifecycle, scales required phases for small, normal, significant, and release-sensitive work, and carries explicit subagent evidence states (`PASS`, `FINDINGS`, `BLOCKED`, `FAILED`) without treating missing output as success.
- **Independent evidence workflow.** Existing intake, development, agent-coordination, code-review, and verification skills now define plan checks, validation/review/audit separation, reproduce → regression → fix → validate → re-audit loops, release-gate inputs, and read-only release decisions. OpenCode and dsh surface lifecycle risk, phase, gates, subagent count, unresolved findings, and release status.
- **Conditional specification gate.** Requirements-driven, behavior-changing, unclear, and external-contract work now follows `INTAKE → SPEC → PLAN`; ordinary bugs and small edits remain proportional.
- **Proof-oriented specifications.** The `spec` skill now produces a proportional engineering contract covering requirements, decisions, constraints, assumptions, invariants, acceptance criteria, proof obligations, counterexamples, dependencies, compatibility, non-goals, and change impact for downstream development, verification, and audit.
- **Materiality and readiness in specifications.** `spec` now distinguishes ordinary, material, and critical requirements; requires status-aware decisions, explicit must-remain-unchanged behavior, investigative challenge, derived audit targets, conflict detection, claim-oriented proof evidence, and readiness blockers for unresolved implementation-critical uncertainty.

## [1.9.4] - 2026-09-10

### Added

- **Evidence-aware maintainer communication (issue #48).** Shared ASK guidance and GitHub-facing workflows now distinguish established evidence from open questions, track report-to-verification phases, and request only the smallest fresh evidence needed after an implementation or release.

## [1.9.5] - 2026-09-10

### Fixed

- **Delegated code-review completion (issue #49).** OpenCode and dsh now clear parent review debt when a completed delegated review emits the explicit `ASK_REVIEW_COMPLETE` handoff marker, while later edits still re-arm the review nudge.
- **Model-agnostic guidance.** Active workflow instructions and router behavior no longer depend on model or provider names, versions, or pricing windows. A CI guard prevents those dependencies from returning to shipped guidance.

## [1.9.6] - 2026-09-10

### Fixed

- **Model-agnostic guidance guard.** The shipped guidance scan now allows platform names and file conventions while rejecting model-family, provider, and model-version references in active workflow instructions.

## [1.9.3] - 2026-09-10

### Fixed

- **OpenCode router installation.** The router now resolves `router-core.js` from both repository checkouts and installed `plugins/core/` layouts. Bash and PowerShell installers also remove stale `nebu-skills-router` plugin entries from `opencode.json`.

## [1.9.2] - 2026-09-08

### Changed

- **Repository-specific style preservation (issue #42).** ASK now hard-enforces local formatting inspection, language-scoped formatter use, compact fitting C# signatures and calls, newline braces, workflow-boundary comments, representative post-format checks, and clean-tree validation. C# uses a 240-character default maximum line width unless `.editorconfig` explicitly overrides it.

## [1.9.1] - 2026-09-08

### Changed

- **Proportional code-smell verification (issue #40).** `verification` now performs an evidence-based smell scan before completion claims, while `improve` owns deeper repository-wide scans and `code-review` remains focused on correctness, requirements, regressions, and design risk.

## [1.9.0] - 2026-09-08

### Added

- **Pragmatic .NET/C# repository standards (issue #37).** `rules/coding-standards.md` now includes scoped guidance for valid `.editorconfig` files, readable C# layout and control flow, ASP.NET Core JSON contracts, pragmatic XML documentation, typed integration tests, KISS architecture, verification order, and separate reporting of dependency warnings.

### Fixed

- **dsh session state isolation (issue #38).** The panel no longer falls back to the most recently touched session when a requested session is unknown. Disposed agent state is removed so review debt cannot leak into another session.
- **Contextual `develop` fallback (issue #39).** `develop` remains the internal route for empty or unmatched prompts, but is no longer shown as a competing user-facing suggestion when a specific skill matches or a skill is already loaded.

## [1.8.3] - 2026-09-07

### Added

- **Codex support.** ASK now documents and verifies Codex-native discovery from the canonical `~/.agents/skills/` root. Installers report the Codex integration without creating duplicate `~/.codex/skills` copies or modifying Codex configuration. Codex has no supported ASK router/widget hook yet, so it receives canonical skills and native skill selection rather than OpenCode's live routing nudges.

### Changed

- **dsh status.** DeepSeek Harness support is now documented as Experimental; dsh installer, router, panel, and generated assets remain intact.

## [1.8.2] - 2026-09-06

### Fixed

- **Interaction-based skill guard.** The router now nudges after five agent interactions without a loaded skill, including sessions with no tool calls, and resets the counter after a successful skill load.
- **Routing state visibility.** OpenCode and dsh now retain matched skill and interaction state consistently for session guidance and panel output.

## [1.6.4] - Unreleased

### Fixed

- **ask-kit-panel client loader registration.** The browser bundle now uses its stable roster id instead of `document.currentScript`; dsh `client-modules` bundles do not provide a reliable script URL, which caused the panel loader to register under no matching id.

## [1.6.3] - Unreleased

### Fixed

- **`develop` skill loads in dsh again (issue #32).** `skills/ask-develop/SKILL.md` shipped with 115 trailing NUL bytes, so dsh's skill provider treated it as a binary file (`FS_NOT_TEXT`) and silently dropped `develop` from the session catalog — the decision tree advertised it while `skill(name: 'develop')` failed with "unknown or no longer available". The NUL bytes are removed and the exports regenerated; `validate-plugin.js` and `export-platform-skills.js` now fail the release when any source `SKILL.md` contains a NUL byte in its first 8192 bytes, so a binary skill file can never ship again.
- **`develop` skill body is now English.** The Dutch prose in `skills/ask-develop/SKILL.md` (staged-delegation and git-workflow sections, model-tiering table) is translated; routing trigger phrases stay multilingual on purpose.

### Changed

- **"beslisboom" terminology removed.** The Dutch term is replaced with English everywhere: the dsh router's injected section is now `ask-kit:router` (was `ask-kit:beslisboom`), and comments, docs, and check labels use "decision tree". The only remaining Dutch strings are the historical stale-preset description that the installers use as a migration trigger and the trigger keywords/phrases the router must catch.

## [1.6.2] - Unreleased

### Fixed

- **`gh-inbox` now surfaces threaded discussion replies.** The discussion fetch queries each comment's `replies` connection — `Discussion.comments` only returns top-level comments and its `totalCount` ignores replies — and the new-item diff counts top-level + threaded replies, so a user reply nested under a comment is triaged like any other new comment instead of being dismissed as a silent edit/reaction (the exact miss behind issue #30). The posting step now also documents that REST cannot create discussion comments (POST returns 404) and that `addDiscussionComment` requires `replyToId` to be the thread's root comment: pointing it at a reply already inside the thread is rejected with "Parent comment is already in a thread".

## [1.6.1] - Unreleased

### Changed

- **Review nudges now steer the agent instead of silently clearing.** In the dsh router row, a completion phrase ("done", "klaar", …) with pending review debt no longer wipes the flags; it queues a load-the-skill steer toward the outstanding review skill (`code-review`, `design-review`, or `session-review` for an armed improvement capture), once per skill per episode, so the widget chip stays visible until the review is actually loaded — which is what clears it via the skill-load flip table. Loading `write-skill` still resolves the improvement intent and resets the steer guard, so a later improvement episode can steer again. Covered by new assertions in `check-dsh-plugin.js`.

## [1.6.0] - Unreleased

### Added

- **Installed-artifact verification.** New `scripts/check-installed-artifacts.sh` runs the installers into fully isolated homes (a fake dsh package shim on PATH makes the dsh preset path testable without a real dsh install) and asserts the deployed user-visible surfaces — the dsh preset description, the router prompt header, the widget status bar, the OpenCode core copy — match the repo strings, sweeps the installed tree for known-stale managed strings, and seeds a stale pre-English preset description to prove a refresh converges back to English (the exact drift that previously survived a green repo-side suite). Wired into the AGENTS.md validation list and CI.
- **Persistent dsh status widget (dual-face package).** The `askkit-1` panel demo is now a real package, `plugins/dsh-panel-widget/`, managed by both installers into `~/.dsh/client-plugins/ask-kit-panel/`: a browser face (lazy-CJS factory bundle registering the `ask-kit-status` entry in `conversation.composer.dock`) and an inert node face so the package also loads as a plain plugin row. It renders prototype semantics only — badge `╌ Agent Skills Kit ╌`, loaded-skill chips, ⚠ code-review/design-review and ✓ improvement nudges — with no decision tree in the UI. The bundle derives its own registration id from its script URL because the client-module boot graph keys bundles by the roster-entry name — the bare package name `ask-kit-panel` — so no machine-specific artifact ships in the repo.
- **Panel state bridge over session projections.** The ask-kit router row now appends the complete post-change tracking state as a whole-value `ask-kit/state` session event on every mutation (the edit flip publishes only on false→true to keep the log quiet) and registers an `askKit` projection unit through a lazy `ctx.inject(["sessionProjections"])`: a pure last-write-wins fold with a hand-rolled schema that keeps the row dependency-free. The widget reads the finished view reactively via `sessions.binding(id).session.projections.faceOf("askKit")` — no polling RPC — and sessions without an askKit value render nothing. Malformed log payloads cannot poison the fold.
- **Installer parity for the widget.** `install.sh` / `install.ps1` copy the package unconditionally, symlink it into `~/.dsh/profiles/node_modules/ask-kit-panel` so the bare name resolves for both the node loader (ESM import of `index.mjs`) and the client-module registry (`require.resolve` of its `package.json`), and manage the roster row idempotently in `~/.dsh/profiles/web/cordis.patch.yml` under marker comments referencing `name: ask-kit-panel`: an existing row is left alone, a bare `[]` placeholder is swapped for the managed section preserving every other line, and any other content gets the section appended after a blank separator. Pointing the roster name at the bare directory made the node face fail to load (Node ESM cannot import a directory); pointing it at `index.mjs` broke the client face (`index.mjs/package.json` is unresolvable), so the bare package name is the only form both faces accept.

### Changed

- `check-dsh-plugin.js` covers the new bridge: projection-unit shape, whole-value event appends, fold behavior (including malformed-payload rejection), schema boundary, and the false→true-only edit flip.

### Fixed

- **Plugin output is always English.** The dsh router row, status widget, and OpenCode variant no longer emit Dutch: the injected prompt section reads "Decision tree — …", the widget status bar shows "no skill loaded" / "⚠ code-review needed" / "✓ capture improvement?", the installer preset description is English, and `rules/agent-skills-kit.md` uses "Decision tree" throughout. Trigger phrases for routing stay intentionally multilingual so Dutch prompts still match. Both installers now migrate an existing preset's stale pre-English description on refresh (only the exact old managed default is replaced; user-edited descriptions survive).
- **`session-review` load clears the improvement flag.** Loading `session-review` now sets `shouldCaptureImprovement` back to false in both the dsh router row and the OpenCode router, so the "file issue" nudge disappears once the review skill is actually loaded — previously only `write-skill` cleared it, leaving the hint on forever. Covered by new assertions in `check-dsh-plugin.js` and `check-router-nudges.js`.

## [1.5.0] - 2026-08-25

### Added

- **dsh slash commands for every kit skill.** The `ask-kit` router row now also registers one command per skill through dsh's plugin-owned command registry (`ctx.commands.register()` via a lazy `ctx.inject(["commands"])`, mirroring how shipped rows like `/plan` register): `/spec`, `/intake`, `/debugging`, … plus companions `/design-review` and `/gh-inbox`. Decision-tree rows double as picker descriptions; a command handler steers the session with a load-the-skill prompt following the platform command-file pattern (per-workflow specifics stay in the skill body), with the typed remainder as focus (`/debugging login crash`). Steered input is wrapped in a proper user message (`id`/`role`/`content`/`source`) because dsh's agent loop forwards inbox items verbatim into the next model request. dsh has no file-based command discovery, so this closes the gap behind OpenCode/Copilot's exported command files — no generated artifacts needed.

### Fixed

- **Docs: wrong dsh command claim.** README and AGENTS.md said dsh skills "already act as slash commands"; in reality dsh only exposes model-facing skill catalogs. The docs now describe the programmatic registration, and `check-dsh-plugin.js` validates the new surface (command count/names, grammar-clean names, companion-description drift against `commands/<name>.md`, steer-handler behavior). Stale "ten skills" wording updated to fourteen.

## [1.4.0] - 2026-08-24

### Added

- **dsh router plugin (optional `ask-kit` agent preset).** `plugins/agent-skills-router.dsh.mjs` ports the OpenCode router to DeepSeek Harness as a Cordis preset row: it appends the decision-tree section to every model step via the `system-prompt/assemble` waterfall (all 12 rows derived verbatim from `routingHintLines()`), tracks per-session skill loads and review/design-review debt through `tools/pre-execute`, `tools/result`, and `agent/inbox/inserted`, clears nudges on completion phrases, and optionally gates bash/edit/write until a skill loads (`blockUntilSkillLoaded` row config, default false). The unified installer (`install.sh` / `install.ps1`) copies the deployed dsh `standard` preset once into `~/.dsh/.agent-presets/ask-kit/`, appends the managed router row, and vendors `core/router-core.js` beside it so no copy can drift; reinstalls refresh only the managed parts.
- **dsh plugin validation.** New `scripts/check-dsh-plugin.js` asserts export shape, config defaults, event wiring, strict-gate behavior, cascade routing of Dutch bug phrases, and decision-tree drift against `core/router-core.js`; wired into the AGENTS.md validation list.

## [1.3.2] - 2026-08-24

### Added

- **Router nudge regression checks.** New `scripts/check-router-nudges.js` drives the plugin through scripted hook sequences (session audit, blocked-tool guard, auto-match, code-review/design-review set-and-clear, completion path) and asserts the exact nudge output; wired into CI as "Validate router nudges".

### Fixed

- **Release gate parity.** `tag-release.sh` and `tag-release.ps1` now run `validate-plugin.js` before tagging — a stale `plugin.json` version can no longer produce a locally green tag that fails the Release workflow (the v1.2.x failure mode).
- **Ghost slash-commands removed on reinstall.** Installers now track managed command and prompt files via `.ask-managed-commands.txt` / `.ask-managed-prompts.txt` manifests in `~/.config/opencode/commands/` and `~/.copilot/prompts/`; files retired from the pack are deleted instead of surviving forever.
- **Single source for the decision-tree hint.** The plugin's blocked-tool message is now derived from `routingHintLines()` in `core/router-core.js` (`OVERVIEW_ROWS`) instead of a hand-maintained string copy.
- **`.dsh` pull-recovery gap closed.** `release-helpers.sh` and `release-helpers.ps1` (used by `update.*`) now restore generated `.dsh/` artifacts during pull recovery, matching `bootstrap.*` behavior.
- **Completion clears design nudge.** A completion phrase now clears `needsDesignReview` alongside `needsCodeReview`, so skipping the design-review filter stops the nudge after wrap-up instead of nagging forever.
- **Doc drift assertions.** `validate-plugin.js` now fails when README's `<code>N skills</code>` badge drifts from the actual skill count, when a skill lacks its `commands/<name>.md` file, or when the decision-tree rows in `rules/agent-skills-kit.md` drift from `OVERVIEW_ROWS`.

## [1.3.1] - 2026-08-20

### Added

- **New `gh-inbox` skill.** `skills/ask-gh-inbox/SKILL.md` processes the current repository's GitHub inbox: resolve the repo, fetch open issues and discussions, diff against `.gh-inbox-state.json`, triage new items, reply where the action is factual and low-risk, report, and persist state. Ships as slash command `gh-inbox`. The standalone `commands/gh-inbox.md` workflow moved into the skill; the command now loads the skill (DRY).
- **Automatic skill-match nudge in the OpenCode router.** `plugins/agent-skills-router.mjs` now runs the prompt through `cascadeRoute` and surfaces a one-line nudge (`→ Match: <skill> — call skill(name: '<skill>') now`) when a non-default skill matches and is not yet loaded, instead of leaving the agent to self-select from the decision tree alone. (#24 follow-on)
- **Provider peak-window warnings.** The router detects the active provider via the `chat.params` hook and warns once per session when a provider's peak window is active: Anthropic/Claude (weekdays 13:00–19:00 UTC, faster session-limit drain) and DeepSeek (01:00–04:00 or 06:00–10:00 UTC, 2x price). (#19)
- **`agent-workflows` progress-update guidance.** New section for long-running background subagents: emit periodic, rate-limited (milestone- or time-based, never per tool call) progress updates to the main channel — status, milestone/phase, approximate progress, blockers, and final output location; surface blocked/failed promptly and stop on completion. (#24)

### Changed

- **`ask-develop` DeepSeek peak rule.** The peak-pricing check now points to the router's automatic DeepSeek warning instead of asking the agent to self-detect the window.

## [1.3.0] - 2026-08-20

### Added

- **New `text-writing` skill.** `skills/ask-text-writing/SKILL.md` produces human-sounding text that avoids detectable AI writing patterns — banned-vocabulary list (loads `references/banned-words.md`), structure/punctuation/accuracy/formatting constraints, voice calibration, and a ten-point self-check before output. For tweets, emails, articles, copy, cover letters, and any text that must not read as AI-generated. Routing row in the decision tree (after `ui-ux`), ships as slash command `text-writing`. Adapted from [jalaalrd/anti-ai-slop-writing](https://github.com/jalaalrd/anti-ai-slop-writing) (MIT); the untracked nested clone in `skills/` is removed.

### Changed

- **`rules/coding-standards.md` markup structure comments.** New hard rule: concise start/end comments around major sections and meaningful components in HTML and other markup, labeling repeated groups without annotating every element; generated output may be minified only when comments and content-sensitive blocks are preserved as required.

## [1.2.1] - 2026-08-18

### Fixed

- **PowerShell installer command and prompt sync.** Windows installation no longer fails because wildcard paths were passed through `-LiteralPath`; generated OpenCode commands and Copilot prompts are now copied item by item.

## [1.2.0] - 2026-08-18

### Added

- **New `design-review` skill.** `skills/ask-design-review/SKILL.md` reviews an existing design, UI, or copy against an anti-default (anti-slop) checklist before shipping: quick-scan signal table, per-section checks (visual, color/typography, copy, UX/IA/a11y, visible code tells, strategic/business tells), a self-check of six questions, and a pushback protocol. Companion to `ui-ux`, not a routing row in the decision tree. Ships as slash command `design-review`.
- **Router nudge after `ui-ux`.** When the `ui-ux` skill is loaded, the plugin sets `needsDesignReview` and appends "→ Design produced — `skill(name: 'design-review')`" until `design-review` is loaded. Mirrors the existing `needsCodeReview` mechanism.

### Changed

- **`ask-ui-ux` gate.** UI workflow now runs output through the `design-review` filter before showing it, and cross-references the skill under `## Use with`.
- **Comments guidance tightened in `rules/coding-standards.md`.** Inline `why` comments are now encouraged, not optional — a comment when in doubt, never line-by-line narration. New file-level purpose comment rule: short intent comment near the top of files whose purpose goes beyond their name (shared modules, core router, platform export targets). Quality checklist updated to match.

## [1.1.0] - 2026-08-18

### Added

- **New `spec` skill — B4Code-style requirements specification.** `skills/ask-spec/SKILL.md` formalizes intent into a validated, traceable spec before development: Capture → Structure → Validate → Transfer, with the four gates (Completeness, Stakeholder, Readiness, Handover) and the truth spine (`Need → Context → Decision → Requirement → Validation → Handover → Build`). Human-owned decisions; AI accelerates, never owns. Routed ahead of `intake` in the cascade, with triggers for spec/requirements/design-brief/decision-register language.
- **Slash commands for every skill.** New canonical `commands/<name>.md` source, one per skill, each loading its skill and applying it to `$ARGUMENTS` (DRY — no duplicated workflows). `export-platform-skills.js` now generates `.opencode/commands/` (OpenCode) and `.github/prompts/*.prompt.md` (Copilot/VS Code). Claude Code and dsh get commands for free because their skills already act as slash commands. Installers sync commands into `~/.config/opencode/commands/` and `~/.copilot/prompts/`. CI/release export checks now also cover the generated command files.

## [1.0.1] - 2026-08-16

### Added

- **DeepSeek Harness (dsh) support.** New `dsh` export target in `scripts/export-platform-skills.js` generates `.dsh/skills/` with dsh-optimized frontmatter (`name` + trigger-augmented `description` capped at dsh's 500-char catalog limit, plus `whenToUse`). The unified installer now installs that variant into `~/.dsh/skills/` (rank 400, shadows the canonical shared copy) and appends marker-delimited routing guidance to `~/.dsh/AGENTS.md` exactly once when dsh is present. dsh needs no plugin wrapper: its native `skill` tool + catalog is the kit's routing model. PowerShell parity included. Preview-API exposure documented in README.

### Fixed

- **Bootstrap pull conflicts on generated dsh assets.** `bootstrap.sh`/`bootstrap.ps1` now treat `.dsh/*` as generated platform artifacts when restoring the managed checkout before a pull.
- **CI export checks cover the dsh target.** The `Ensure generated exports are committed` check in `ci.yml`/`release.yml` now also covers `.dsh/skills/*/SKILL.md`.

## [1.0.0] - 2026-08-16

### Changed

- **First 1.x release.** Marks the stable, platform-portable skill-pack baseline for OpenCode, GitHub Copilot, and Claude Code.

## [0.6.1] - 2026-07-30

### Fixed

- **`coding-standards.md` now installed on all platforms.** OpenCode already had it, Claude Code did not — `rules/coding-standards.md` is now also copied to `~/.claude/rules/`. Copilot instructions now include a summary and reference. (#18)
- **Platform-independent SKILL.md reference.** `rules/coding-standards.md` → `coding-standards.md` in `ask-code-review/SKILL.md`, so the path works regardless of where the rules are installed. (#18)
- **Release guard: validate external skill references.** `validate-plugin.js` now checks that every `rules/<file>` referenced in backtick quotes in SKILL.md actually exists in `rules/`. Blocks future releases with dangling references. (#18)

## [0.6.0] - 2026-07-29

### Added

- **Develop skill: staged delegation pattern.** New `Delegate (staged)` mode for sequential dependency chains — each stage has its own complexity tier, the main agent orchestrates with per-stage validation and commit. The model tiering table maps task complexity (light/standard/heavy) to agent type (mini→flash, default→flash, high→pro). Peak-pricing check (DeepSeek peak hours) before every dispatch. (#18)
- **Intake skill: stage detection in execution planning.** New check in the planning flow: detects whether work splits into dependent stages with mixed complexity. 10 new trigger phrases for stage signals. Expanded `AMBIGUITY_PHRASES` in router-core. (#18)
- **Agent-workflows skill: cross-reference to staged delegation.** The "Not a good fit" section now points to `develop` staged delegation for sequential dependency chains. (#18)

## [0.5.9] - 2026-07-28

### Fixed

- **PowerShell installer tolerates minimal or malformed `opencode.json`.** `instructions`, `plugin`, `permission`, and `permission.external_directory` are now initialized safely under `Set-StrictMode -Version Latest`, preventing missing-property failures during bootstrap/install.
- **PowerShell installer no longer requires admin for OpenCode skill links.** Per-skill link creation now uses the existing symlink-or-junction fallback path, matching the non-admin-safe behavior used elsewhere in the installer.
- **Release automation added.** GitHub Actions now validates changes on pushes and pull requests, then tags and publishes a GitHub Release when a versioned change reaches `main`.
- **Release metadata and routing checks synchronized.** The Claude plugin manifest now matches `VERSION`, and routing assertions use the current `improve` skill name.

### Changed

- **Intake skill: pair programming flow added.** New section with a plan→present→validate→implement flow for pair programming sessions. Triggers extended with "we moeten dit aanpakken", "laten we dit doen", "pair programming", "samenwerken". (#17)
- **Develop skill: "Plan if missing" tightened.** For new or unclear scope, intake is loaded instead of inline planning. (#17)

## [0.5.8] - 2026-07-28

### Changed

- **ask-ui-ux geüpdatet naar ui-ux-pro-max v2.x.** SKILL.md herschreven met v2 features: 161 reasoning rules, priority tabel, Design Dials (variance/motion/density), Persist pattern (MASTER.md + page overrides), uitgebreide werkstroom. Scripts (core.py, search.py, design_system.py) geüpdatet met BM25-engine, 12 domeinen, 22 stacks. Toegevoegd: validate_data.py, unit tests, references/pro-rules.md en quick-reference.md. Nieuwe data: app-interface.csv, google-fonts.csv (1924 fonts), motion.csv, 9 extra stack CSVs (angular, laravel, threejs, javafx, wpf, winui, avalonia, uno, uwp).

## [0.5.7] - 2026-07-28

### Fixed

- **PowerShell bootstrap/update pull.** Git's normal stderr output no longer terminates the installer before its exit code can be handled on Windows PowerShell.

## [0.5.0] - 2026-07-27

### Changed

- **Agent self-selects skills via the decision tree.** Router no longer does automatic phrase-based skill matching. Instead, `buildSkillOverview()` injects a decision tree every prompt — agent evaluates the task and loads via `skill(name: '...')`. Eliminates false positives and gives the agent full autonomy. README diagram and Router section updated.
- **Context-aware nudges in router.** Tracks tool usage, code edits, and skill-load events. Nudges when code is edited without review, or when many tools run without loading any skill. Session-start audit shows all available skills with descriptions.
- **Skill triggers enriched.** `develop` (rewrite, refactor, coordinator), `debugging` (slow startup, timeout, crash loop, None), `verification` (test de fix, cleanup, validate), `code-review` (check de wijziging, review changes, second look). Corresponding cascade phrase lists updated.
- **hasPhraseSignal uses word-boundary regex.** Prevents false positives (e.g. "prove" matching inside "improve") for the completion-state check.
- **Plugin error handling.** `tui.prompt.append` wrapped in try/catch — plugin errors don't break the session.
- **rules/agent-skills-kit.md ships with installer.** Beslisboom usage instructions registered in `opencode.json` instructions array so every new session has the decision tree context. Both `install.sh` and `install.ps1` updated.
- **AGENTS.md updated.** New-session validation steps (decision-tree check, plugin registration check, export check).

## [0.5.1] - 2026-07-27

### Fixed

- **install.sh copies rules instead of symlinks.** Bootstrap/update uses a temp checkout (`/tmp/agent-skills-kit-release-*/`) — symlinks broke after cleanup. Rules (`coding-standards.md`, `agent-skills-kit.md`) now copied to target for stable persistence across reboots and upgrades.

## [0.5.3] - 2026-07-27

### Fixed

- **Plugin .mjs instead of .js.** OpenCode `package.json` lacks `"type": "module"`, so `.js` was loaded as CommonJS — a plugin using `import/export` failed silently, no hook fired. `.mjs` forces ESM regardless of `package.json`.
- **Destructive tools blocked until a skill is loaded.** `tool.execute.before` blocks `edit`/`write`/`apply_patch`/`bash` while `skillsLoadedCount === 0`. The error shows the complete decision tree.

## [0.5.2] - 2026-07-27

### Changed

- **First-action instruction in plugin hook.** `buildSkillOverview` shows "Load matching skill *now*" until a skill is loaded, then "Decision tree — load different skill". No longer depends on the passive `rules/agent-skills-kit.md` document.
- **`rules/agent-skills-kit.md` back to pure reference.** No more "first action" instruction — the plugin hook injects the directive copy.
- **Duplicate const fix** in `buildSkillOverview` (router-core.js).

## [0.5.4] - 2026-07-27

### Fixed

- **Router-core require path in plugin.** `require(resolve(here, "core/router-core"))` resolved to `plugins/core/` instead of the project root — the plugin failed with `MODULE_NOT_FOUND`. Path corrected to `../core/router-core`.

## [0.5.6] - 2026-07-28

### Changed

- **code-review skill now enforces coding-standards.md explicitly.** Intro clarifies coding-standards hard rules (intent comments, DRY, meaningful names, explicit shapes, language rules, fail-fast) are correctness — not style. Review checklist includes dedicated coding-standards check.

## [0.5.5] - 2026-07-28

### Added

- **develop skill: destructive-operations guardrail.** Rule 11 added: no modifying/deleting external system state (entity registries, databases, remote config) without showing the user what will change and getting confirmation before acting. Prevents autonomous HA entity registry mutations. (#13)
- **AGENTS.md: coding-standards priority over system prompt.** Explicit priority rules: `coding-standards.md` takes precedence over generic "no comments" rules; Ponytail's boilerplate restriction does not apply to purpose comments. (#14)

## [0.4.1] - 2026-07-24

### Changed

- **Renamed `github-issues` → `session-review`.** Skill refocused on agent self-review of skill usage and filing improvements in `MarkBovee/agent-skills-kit`. General issue filing kept as secondary mode. Router cascade updated to new skill name and phrases.
- **Router cascade reordered by lifecycle stage:** Start → Execute → Validate → Improve → Coordinate → Product. README diagram and legend updated accordingly.

## [0.4.0] - 2026-07-24

### Added

- **Git workflow als standaard in `develop` skill.** Feature/bugfix/hotfix branches, meteen draft PR, squash merge, cleanup. Vervangt `dev-release-flow` (verwijderd).

### Changed

- **Skills hernoemd (breaking):** `kaizen`→`develop`, `kickoff`→`intake`, `writing-agent-skills-kit`→`write-skill`. Router constants, plugin, cross-refs, exports, README, AGENTS.md, install scripts allemaal mee.
- **Router cascade:** `DEV_FLOW_PHRASES` verwijderd, `WRITING_PHRASES`→`WRITE_SKILL_PHRASES`.
- **Export script:** hardcoded skill references geüpdatet (CLAUDE.md, copilot-instructions.md).

### Fixed

- **`home-assistant` frontmatter:** YAML folded scalar (`>`) brak `parseFrontmatter`. Omgerekend naar single-line description.
- **`home-assistant` te lang:** 353→83 regels SKILL.md + aparte REFERENCE.md (128 regels). Skill verplaatst naar persoonlijke `~/.config/opencode/skills/`.

### Removed

- **`dev-release-flow` skill verwijderd.** Git workflow zit nu in `develop` als standaard.
- **Install scripts:** stale skill lijst uitgebreid met `kaizen`, `ask-kaizen`, `kickoff`, `ask-kickoff`, `refactor`, `ask-refactor`.

## [0.3.8] - 2026-07-23

### Changed

- **copilot-instructions.md:** "always invoke code-review after every edit" → only for meaningful/subtle/risky changes. Trivial edits skip review.
- **code-review triggers verscherpt:** `diff`, `after code changes`, `after coding`, `before claiming done` verwijderd. Laadt alleen nog bij expliciete review-intent.

## [0.3.6] - 2026-07-21

### Changed

- **skills/ask-agent-workflows/SKILL.md** aangescherpt: default-delegate reflex, partial/blocked/timeout contract, stuck recovery. Overlap verwijderd, 124→106 lines strakker. (`## Good fit`, `## Context retention`, `### Output contract`, `### Concrete flows`)

## [0.3.5] - 2026-07-21

### Changed

- **skills/ask-agent-workflows/SKILL.md** uitgebreid met context-retentie denkkader, output contract, concrete flow voorbeelden, en keep/delegeer tabel. Beter subagent gebruik bespaart hoofdcontext. (`## Not a good fit`, `## Context retention`, `### Output contract`, `### Concrete flows`)
- **Cavecrew skill verwijderd** uit opencode — vervangen door context-retentie patronen in agent-workflows skill.

## [0.3.4] - 2026-07-21

### Removed

- **ask-skill-finder** verwijderd. `core/community-skills.js`, `core/community-skills-index.json` (257KB), `scripts/fetch-community-skills-index.js` en alle runtime bundling verwijdert. AI agent context niet langer belast met ~290KB aan community index data.

### Changed

- **AGENTS.md compressed to caveman format.** ~60% shorter (8KB→3.3KB). Fewer tokens per session.
- **AGENTS.md coding-standards inline replaced with a reference to `rules/coding-standards.md`.** No more duplicated content.
- **Router hints compressed.** `buildRoutingLines()` output ~70% shorter (~1KB→~300B per prompt injection).
- **router-core.js + plugin compressed.** router-core 16KB→13.5KB, plugin 6KB→4.9KB. Total ~8KB saved in mandatory context per session.
- **update.sh/update.ps1 cleaned up.** No more community-skills index refresh during update.
- **README cleaned up.** Platform matrix, maintenance, repo map without skill-finder references.

## [0.3.3] - 2026-07-21

### Fixed

- **coding-standards.md made language-agnostic.** Removed C#-specific rules, added intent-comments hard rule, per-language sections (JS/TS, Python, Go, Rust, Shell), expanded delivery patterns and quality checklist.
- **AGENTS.md description rule relaxed.** No longer enforces "Use when..." prefix — requires accurate, informative description.
- **DRY fixes: duplicate helpers consolidated into router-core.** `unique()`, `toSingleLine()`, `stripFrontmatter()` defined once, imported everywhere.
- **cascadeRoute comment numbering fixed.** Duplicate step 3 removed, cascade order 1-11 matches body.

## [0.3.2] - 2026-07-21

### Fixed

- **plugin.json version drift synced with VERSION.** plugin.json was stuck at 0.1.19 while VERSION read 0.3.1. Bumped to match canonical VERSION source.
- **validate-plugin.js now accepts `ask-{name}` directory pattern.** Skills use `ask-` prefix for directory names (`ask-debugging/`) but frontmatter `name` strips it (`debugging`). Validator now accepts both exact match and `ask-{name}` convention, fixing 10 false-positive errors.

## [0.3.1] - 2026-07-21

### Fixed

- **agent-skills-router plugin rewritten for OpenCode's actual plugin API.** The old plugin used `chat.message`, `experimental.chat.system.transform`, and `tool.definition` hooks that do not exist in OpenCode. Replaced with `tui.prompt.append` (routing hints injected per-prompt), `session.created`, and the existing `tool.execute.before`/`after` that already worked. Plugin format changed from CommonJS to ESM for OpenCode compatibility.

## [0.3.0] - 2026-07-21

### Changed

- **Skill display names stripped of `ask-` prefix.** Frontmatter `name`, router constants, cascade text, docs, cross-refs, and generated exports all use short names (`debugging`, `kaizen`, `code-review`, etc.). Directory names and file paths keep the `ask-` prefix for namespace isolation.

## [0.2.2] - 2026-07-21

### Fixed

- **agent-skills-router plugin now actually activates.** Installer patched `opencode.json` `plugin` array to include `./plugins/agent-skills-router.js`. Previously the file was copied but never registered — plugin never ran, so no routing hints were injected and no skills were auto-suggested.
- **First-turn routing blind spot fixed.** `system.transform` hook now runs `cascadeRoute` directly on the user's message when session state has no prior matches, so routing hints are available from turn 1 instead of turn 2+.
- **Hardened skill-loading enforcement.** System prompt now includes a CRITICAL instruction: the model MUST call `skill` at task start before any code or tools. Same mandate injected into the `skill` tool's definition description.

## [0.2.1] - 2026-07-21

### Added

- **Global coding standards injected via OpenCode instructions.** `rules/coding-standards.md` ships coding principles, C# rules, EF Core practices, and quality checklist. Installer copies it to `$OPENCODE_DIR/rules/` and patches `opencode.json` `instructions` array so it loads every session automatically. Supports idempotent reinstall — already-present entry is never duplicated.

## [0.2.0] - 2026-07-20

### Changed

- **Skills reduced from 17 to 10.** Merged overlapping skills to eliminate redundancy and make routing predictable:
  - `ask-brainstorming` + `ask-planning` + `ask-kickoff` → `ask-kickoff` (pre-execution: design, scoping, planning)
  - `ask-implementation` → `ask-kaizen` (mode selection + cheap-first escalation absorbed into default baseline)
  - `ask-workspace-wrapup` → `ask-verification` (wrap-up pattern merged into verification)
  - `ask-refactoring` → `ask-improve` (refactoring as a category in the audit skill)
  - `ask-skill-improvement` → `ask-writing-agent-skills-kit` (one meta-skill for writing + improvement)
  - `ask-using-agent-skills-kit` removed (router always active; fallback skill served no purpose)
- **Router rewired from score-based to deterministic cascade.** Signal phrases checked in priority order; first match wins. No more ad-hoc scoring + 5 correction layers.
- **`execution_tier` added to all 10 skills.** Every skill declares its cost tier (`light`/`standard`/`heavy`):
  - `light`: `ask-agent-workflows`, `ask-github-issues` → Flash model, mini subagent
  - `standard`: `ask-kaizen`, `ask-kickoff`, `ask-code-review`, `ask-debugging`, `ask-verification`, `ask-writing-agent-skills-kit` → Flash model, default agent
  - `heavy`: `ask-improve`, `ask-ui-ux` → Pro model, high agent
- System prompt injection now shows the cascade order for transparency.
- Export script references updated: `ask-skill-improvement` → `ask-writing-agent-skills-kit`.

### Removed

- 7 skills: `ask-brainstorming`, `ask-planning`, `ask-implementation`, `ask-workspace-wrapup`, `ask-refactoring`, `ask-skill-improvement`, `ask-using-agent-skills-kit`.
- Scoring functions (`scoreSkill`, `findMatches`) and 5 ad-hoc routing correction functions from `router-core.js`.

### Added

- `cascadeRoute()` in `router-core.js` — deterministic cascade router with phrase-based signal detection.
- Per-cascade-step signal phrase sets: `BUG_PHRASES`, `IMPROVE_PHRASES`, `UI_PHRASES`, `ISSUE_PHRASES`, `AGENT_PHRASES`, `WRITING_PHRASES`, `COMPLETION_PHRASES`, `AMBIGUITY_PHRASES`.

## [0.1.19] - 2026-07-14

### Added

- README now documents the cost-aware execution-profile mechanism (`execution_tier`/`delegation_default` frontmatter, tier table, and how hosts should read the injected "Suggested execution profile" hint).
- `ask-improve` and `ask-github-issues` now declare `execution_tier`/`delegation_default` (`heavy`/`prefer-subagent` and `light`/`prefer-subagent` respectively) so cheap-first routing reflects their actual default scope.
- `ask-agent-workflows`, `ask-planning`, `ask-refactoring`, and `ask-verification` gained `## Use with` cross-references for better skill-to-skill collaboration.
- The Copilot `SessionStart` hook now surfaces the same cost-aware default hint as the OpenCode router plugin.
- `scripts/validate-plugin.js` now validates `execution_tier`/`delegation_default` frontmatter values against the enums exported from `core/router-core.js`.

### Changed

- `ask-agent-workflows` cheap-first guidance now also calls out picking the smallest/cheapest model class when a delegation surface exposes a model parameter.

## [0.1.18] - 2026-07-13

### Added

- VS Code and GitHub Copilot agent-plugin manifest with native Agent Skills and lifecycle hooks.
- Lightweight hook routing that reuses the canonical skill router without executing tools or commands.

## [0.1.17] - 2026-07-01

### Changed


## [0.1.16] - 2026-06-30

### Fixed

- repaired the managed skill reinstall path so exported skill frontmatter stays parseable in editor-native skill roots

## [0.1.15] - 2026-06-30

### Added

- `ask-improve` skill for structured codebase audits and audit-driven implementation plans

### Changed

- Router trigger hygiene: removed duplicate triggers (`version bump`, `bump version`, `release notes`, `changelog`) from `ask-implementation` (owned by `ask-agent-workflows`); removed `code review` from `ask-improve` (owned by `ask-code-review`)

### Fixed

- `check-trigger-overlap.js` now passes cleanly with no duplicate triggers

## [0.1.14] - 2026-06-09

### Changed

- remove the per-host bootstrap and update alias scripts in favor of one generic `scripts/bootstrap.*` and one generic `scripts/update.*` entrypoint per shell
- simplify the README and agent docs to document one bootstrap flow, one install flow, and one update flow instead of six host-named wrappers

## [0.1.13] - 2026-06-09

### Changed

- replace the three per-platform install entrypoints with one unified installer per shell (`scripts/install.sh` and `scripts/install.ps1`)
- centralize managed skills under `~/.agents/skills/` as the single source of truth for VS Code / Copilot and OpenCode skill discovery
- bootstrap and update entrypoints now delegate to the unified installer instead of separate per-platform install scripts
- non-default install roots now flow through `AGENTS_DIR`, `COPILOT_DIR`, `OPENCODE_DIR`, and `CLAUDE_DIR` environment variables instead of the old per-script positional installer arguments

### Fixed

- unified installer now removes older managed skill copies from `~/.copilot/skills/`, `~/.config/opencode/skills/`, and `~/.claude/skills/` so stale duplicated installs do not survive the new shared-root layout
- when `~/.claude/` already exists, the installer now recreates `~/.claude/skills` as a link back to `~/.agents/skills/` while still maintaining Claude rules under `~/.claude/rules/`

## [0.1.12] - 2026-06-09

### Changed

- centralize managed-skill cleanup and manifest helpers in the shared release helper scripts so Copilot, Claude Code, and OpenCode installers no longer duplicate the same stale-skill logic in each installer entrypoint

### Fixed

- Copilot and Claude Code installers now clean up older legacy installs from `~/.agents/skills/` during upgrades instead of leaving that legacy global path behind on machines that moved to editor-native install roots
- document the verified editor-specific install roots and clarify that `~/.agents/` is a legacy cleanup location, not the single canonical global install target across all supported editors

## [0.1.11] - 2026-06-09

### Fixed

- close the lingering issue loop around `ask-skill-finder` host-capability gating by shipping the execute-versus-proposal rubric already present on `main` and validating that unsupported hosts fall back cleanly to proposal mode
- close the lingering PowerShell bootstrap helper-path issue by validating the managed-checkout bootstrap flow end-to-end and shipping the clearer incomplete-checkout handling already present in the bootstrap scripts

## [0.1.10] - 2026-06-09

### Changed

- router scoring now emits a cost-aware execution profile so bounded chores such as version bumps, changelog edits, and release notes default to a cheap `mini`/small-agent path with subagent preference when the host supports it
- `ask-agent-workflows`, `ask-implementation`, and `ask-kaizen` now encode an explicit cheap-first escalation path so simple mechanical work stays off high-cost agents until scope or validation demands escalation

## [0.1.9] - 2026-06-05

### Changed

- `ask-code-review`: mandatory after every code edit; review depth scales with risk but no edit skips review — tiny changes get a quick checklist pass instead of self-review bypass
- `export-platform-skills.js`: generated Copilot and Claude instructions now enforce always-invoke review rule instead of the softer handoff-only trigger

## [0.1.8] - 2026-06-03

### Fixed

- bootstrap scripts now recover older managed checkouts that are dirty only because generated `.github`, `.claude`, or `CLAUDE.md` artifacts drifted locally before retrying `git pull`
- update scripts now use the same generated-artifact recovery path before pulling a managed checkout forward

## [0.1.7] - 2026-06-03

### Changed

- `ask-skill-finder` now defines an explicit execute-mode capability rubric for OpenCode, GitHub Copilot, Claude Code, and unknown hosts, and now falls back to proposal mode immediately when any required local runtime capability is missing or uncertain

### Fixed

- PowerShell bootstrap scripts now stop on failed `git clone` and `git pull` calls instead of surfacing a misleading missing-helper error after native git failures
- bootstrap scripts now report incomplete managed checkouts with a direct delete-and-rerun recovery hint across PowerShell and shell entrypoints

## [0.1.6] - 2026-06-03

### Changed

- `ask-skill-finder` now ships a self-contained runtime bundle under `skills/ask-skill-finder/runtime/`, including the helper module, cached community index, and standalone refresh script
- `scripts/export-platform-skills.js` now resyncs the bundled skill-finder runtime from the canonical helper and fetch-script sources before regenerating Copilot and Claude exports
- documented the bundled skill-finder runtime and platform packaging behavior in `README.md`

### Fixed

- fixed `ask-skill-finder` references so OpenCode, Copilot, and Claude exports no longer depend on missing repo-root helper or script paths at runtime
- fixed concurrent Copilot and Claude installer runs so shared export generation now serializes instead of racing on `.github/skills/` and `.claude/skills/`

## [0.1.4] - 2026-06-03

### Changed

- router scoring now loads `ask-kickoff` more aggressively for ambiguous or close-call starts and pulls `ask-kaizen` in earlier for concrete executable requests
- `ask-kaizen` and `ask-kickoff` frontmatter triggers now cover more real user phrasing so both skills surface earlier from the router

## [0.1.3] - 2026-06-03

### Added

- added `scripts/tag-release.sh` and `scripts/tag-release.ps1` so release tags now derive automatically from `VERSION`, with optional push support for the current branch and tag

### Changed

- `scripts/check-release-readiness.js` now treats `scripts/tag-release.*` as release-sensitive shipped surfaces
- documented the version-based release tagging flow and dry-run checks in `README.md`

## [0.1.2] - 2026-06-03

### Changed

- `ask-ui-ux` now defaults Playwright screenshot capture examples to `--wait-for-timeout 6000` and explicitly prefers a small `networkidle` script for lazy-loaded or highly animated pages
- `ask-ui-ux` now tells screenshot-based vision review loops to locate each issue and apply the fix immediately unless the overall visual direction itself is in doubt

## [0.1.1] - 2026-06-03

### Changed

- documented release discipline for agents so shipped fixes now require a patch bump unless explicitly kept unreleased
- release guidance and readiness checks now call out that bootstrap and update users only receive shipped fixes after the matching stable tag exists

### Fixed

- `scripts/check-release-readiness.js` now fails when shipped install surfaces changed since the latest stable tag but `VERSION` was not bumped above that tag

## [0.1.0] - 2026-06-03

### Added

- added root `VERSION` file as the canonical release version source
- added per-platform `.agent-skills-kit-install.txt` manifests so users can inspect installed version, ref, and commit locally
- added `scripts/check-release-readiness.js` to validate `VERSION` and changelog structure before a release tag is cut
- added this root `CHANGELOG.md` and linked it from `README.md`

### Changed

- bootstrap and update scripts now resolve the latest stable SemVer tag before reinstalling managed assets
- stable update scripts now report the current and target managed version instead of always pulling the active branch blindly
- documented the stable release flow, release metadata, and bootstrap fallback behavior in `README.md`
- removed the `ask-test-driven-development` skill and folded proof-oriented guidance back into `ask-kaizen`, `ask-debugging`, and `ask-verification`

### Fixed

- aligned `ask-using-agent-skills-kit` with the full 17-skill roster so fallback routing now explicitly covers `ask-github-issues` and `ask-skill-finder`
- installers and updates now remove stale managed skills during reinstall, including retired skills such as `ask-test-driven-development`
