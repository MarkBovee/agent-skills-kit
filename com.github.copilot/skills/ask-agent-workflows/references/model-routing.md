# Subagent model routing

Choose a model for the delegated task, not by inheriting the coordinator's default. Complexity tiers guide the decision but do not select a model by themselves.

| Tier | Claude model and effort | Task | Examples | Escalate when |
| --- | --- | --- | --- | --- |
| `light` (user term: light) | Haiku | Mechanical | Locate files, bounded grep, straightforward extraction, summarize routine command output | The result is ambiguous, incomplete, or needs material judgment. |
| `standard` (user term: medium) | Session model at low effort, or Sonnet as a subagent | Workflow work and review | Workflow skills (develop, debugging, research, verification, improve), bounded research, implementation, validation, normal code review | Evidence shows cross-cutting reasoning, unresolved correctness/security risk, or a cheaper pass failed. |
| `deep` (user term: heavy) | Opus at medium or high effort | High-judgment | Architecture tradeoffs, difficult root-cause analysis, ambiguous invariants, broad counterexample analysis | This is a deliberate starting choice; state why low effort is insufficient. |

The tier names stay `light`, `standard`, and `deep` in every file. The "user term" column is the vocabulary people use in conversation.

## Workflow floor

Workflow skills run at the `standard` floor. When the session model is Sonnet or Opus, routine skill work runs inline on the session model at low effort: a cold subagent would re-derive context the session already holds, on a model no stronger than the session's. Delegate a workflow skill to the Sonnet worker (`ask-worker`) when the session model is below Sonnet (Haiku), or when the work is large, parallel, or would flood the session context. `deep-research` (tier `deep`) stays on the session model because it dispatches its own subagents; the worker cannot start agents. Intake stays on the session model because it asks the user questions, and a subagent cannot answer them interactively. Haiku handles only bounded mechanical sub-steps, such as search, grep, or summarizing command output.

Use the lowest capable model and effort, a narrow handoff, and a concise output contract. Do not spawn redundant workers or retry unchanged work on a more expensive model. Escalate only for a concrete gap, failed validation, or increased scope. `deep` describes task complexity; on an Opus session it means raising effort, not switching model.

## Mechanical runs: tests, checks, deploys

Running a fixed list of commands is `light` work. Delegate it to `ask-runner` (Haiku, effort low), not to the session model or Sonnet. The runner executes the listed commands in order and writes each command's full output to its own log file under `logs/ask-runner/<run-id>/`. Its report lists the exit code, the log path, and the line count for each command, plus the first error line of any failure. It never edits or stages files. It commits, pushes, tags, or publishes only through a command the brief names and the user approved. It checks that the log directory is git-ignored before it runs anything. The coordinator opens only the logs it needs, so the full output stays out of the main context unless a failure requires it.

- **Checks and test suites:** dispatch `ask-runner` with the working directory, the ordered commands, and the phase (`VALIDATE`). Its `ASK_WORKFLOW_PASS` or `_FINDINGS` is validation evidence, never review or audit evidence.
- **Deploys, releases, tags, and pushes:** these are outward-facing. Dispatch `ask-runner` only after the user has explicitly approved that exact command, and name it in the brief. Without approval, the runner reports `BLOCKED`. Use phase `RELEASE_GATE`.
- **Judgment stays out of the runner:** whether a failure is a real defect, whether a change is ready, and whether a diff passes review go to `ask-reviewer` or `ask-auditor` on the exact diff, or to the coordinator. A runner pass never satisfies a release gate on its own.
- **Check the brief before dispatch (intake gate):** before any `ask-runner` or `ask-worker` starts, confirm the brief names the working directory, the ordered commands, the phase, the log directory, and, for a deploy or release, the exact approved command. If anything is missing or ambiguous, stop and run `ask-intake` on the session model first, because intake asks the user and a subagent cannot. Dispatch only after the brief is complete.
- **Do not escalate on failure by default:** a failing command goes back to the coordinator with its output. Re-run only after a fix, and not on a larger model.

## Effort

Model tier is not the only cost lever: reasoning effort changes tokens a lot. The ASK agent files set `effort` in frontmatter (`medium` for `ask-reviewer` and `ask-auditor`, `low` for `ask-worker` and `ask-researcher`); Claude Code documents the field (`low`, `medium`, `high`, `xhigh`, `max`) and a per-invocation `effort` parameter on the Agent tool (Claude Code 2.1.292 or later, non-fork subagents), which overrides the frontmatter. Never default subagents above `medium`; raise it per call with a stated reason.

The session itself follows the same ladder. A common setup is Opus at low effort for questions, orchestration, and routine work, with medium or high reserved for genuinely hard problems. Raise effort before switching model: on an Opus session, `deep` work means medium or high effort on the same model. Say when a task warrants more effort than the session runs at, so the user can raise it; the session cannot change its own effort. The `CLAUDE_CODE_EFFORT_LEVEL` environment variable overrides both, so confirm the effort that actually ran. On hosts without an effort setting, keep the budget in the prompt (scope, tool-call ceiling, P0/P1 only).

## Claude Code

The ASK custom agent files in `agents/` use `model: sonnet` as their fallback, so omitting a model at dispatch does not intentionally inherit Opus. When Claude Code supports model selection on the Agent invocation, the coordinator should still pass the selected model for that task; the invocation choice takes precedence over agent frontmatter.

Claude Code accepts the `haiku`, `sonnet`, and `opus` aliases. They resolve to the model family version currently selected for the account/provider. Organization or provider restrictions may substitute a requested model or fall back to another model, including the session model. A frontmatter default or invocation parameter is therefore a request, not proof of the model actually used. Verify the active model in `/tasks`; if a cheaper choice resolves to Opus, report the configuration conflict and do not claim cost-aware routing succeeded.

The built-in `Explore` agent generally follows the parent model; a user- or project-level agent named `Explore` can override it with its own model. The built-in `Plan` agent inherits the parent model, and `CLAUDE_CODE_SUBAGENT_MODEL` alone does not change Explore or Plan. Do not claim the coordinator can choose a model per task for these built-in paths unless the host exposes that control. Use an ASK custom agent with an explicit model when coordinator-controlled research is required.

`CLAUDE_CODE_SUBAGENT_MODEL` is a fallback setting, not a substitute for per-task choices. Do not use `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` for this workflow: it forces one model onto subagents and prevents the coordinator from selecting a different model per task.

## Other harnesses

Use the host's supported per-invocation model selector when available. Treat `light`, `standard`, and `deep` as portable task tiers, not universal model names. If the host cannot select a model per task, use its explicit agent default, state that limitation, and verify the resolved model when the host provides a way to do so.
