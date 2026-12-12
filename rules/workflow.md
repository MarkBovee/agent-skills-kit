# ASK Workflow Mandate

- Use the installed router to select the most specific matching workflow skill before substantial work, then read the `SKILL.md` path the router shows (shared install: `~/.agents/skills/ask-<name>/SKILL.md`). Do not invoke model-invocation-disabled leaf skills through a native Skill tool; plugins may use their own dispatch paths.
- After a checkpoint, compaction, or resume, treat summarized skill use as historical: re-read the matching workflow skills and compare the plan and gate ledger with the repository before editing.
- Large, multi-issue, exhaustive, compatibility-sensitive, or release-sensitive work: load `intake`, create plan artifact, classify risk, set must/should/could, complete plan-check by a fresh subagent before execution.
- Maximum-result brief: classify every evidence-backed item as must, should, could, or explicitly out. Deferred item needs reason and revisit trigger.
- Delegate independent research, validation, review, and audit when required by risk or when a separate context materially improves evidence. One coordinator reconciles evidence and integrates final result.
- Where the host runs dynamic workflows, offer one (what it does, agent count, rough cost) instead of hand-coordinated subagents when the work fans out over about ten or more independent items that each need judgment, or needs many independent cross-checks; purely mechanical edits stay a Batch or scripted pass. Start it only after the user opts in; a task that merely fits is not an opt-in. Settle scope first, name a model tier per stage, and keep the review and audit gates outside the run.
- Never declare merge, release, or tag readiness from self-review alone. Release-sensitive work needs independent validation, review, audit, and release-gate evidence from outside implementer context.
- Keep repository-specific names task-local, never generic workflow behavior.
- Gate once on the final diff, never while iterating. Every review or audit dispatch states scope paths and the validation evidence already gathered, and asks for P0/P1 only (a tool-call ceiling is an optional safety net); P2 notes become follow-ups, not new rounds. A delta gate runs only for a behavior change and only the gate that matches the finding.
- Run evals and their judges on the smallest model tier that can do the job (`light`; Haiku on Claude). Use a larger one only with a stated reason and the user's approval.

## Compact instructions

When summarizing the conversation for compaction, write these sections in order, each short and concrete:

- **Objective**: what the user wants and what done looks like.
- **Requirements**: the user's constraints and non-goals, close to their own words.
- **Decisions**: each settled decision with its reason, and rejected options not worth revisiting.
- **Work State**: Completed, Active, Blocked.
- **Next Move**: numbered steps the next agent runs first.
- **Relevant Files**: exact paths with one line on why each matters, plus the plan path and branch.
- **Important Context**: evidence, numbers, uncommitted work to preserve, and open questions.

Keep the plan path, the gate ledger (which gates passed, on which diff), and the dirty-tree state. Do not invent facts; mark anything unverified.
