# Staged delegation and dynamic workflows

## Staged delegation

Use when refactoring splits into dependent steps with mixed complexity (e.g. service-by-service refactor). Not for parallel work — use plain `Delegate` for that.

1. **Break work into ordered stages.** Each stage builds on the previous one. No parallelism.
2. **Tag each stage with a complexity tier** (light/standard/deep). Use the tier names from the skill.
3. **Dispatch stage N** with the right execution tier. Output must contain the dependency for stage N+1.
4. **Validate.** Does the output match scope? Tests green? If not: re-dispatch with a narrower scope instead of taking over yourself.
5. **Commit per stage** on the work branch. Only proceed to stage N+1 on green.
6. **Re-dispatch on failure.** Reformulate the subtask more specifically and dispatch again. Only do it yourself for trivial corrections.

Output contract per stage (see `agent-workflows` for the full contract):
- Structured output, no narrative
- Dependency for the next stage
- Test results

## Dynamic workflow

When the host can run dynamic workflows, check this before choosing Delegate. Dynamic workflow mode needs all four:

1. **Fan-out shape.** About ten or more independent items get the same operation and each needs judgment (migrate every component, audit every endpoint, review every changed file), a check-and-fix loop runs over about ten or more independent failures, or many findings each need an independent cross-check. Fewer items, and purely mechanical edits that one Batch or scripted pass handles safely, stay Direct, Batch, or Delegate: a workflow costs far more than a conversation.
2. **Independent items.** No two agents edit the same file; each owns a disjoint set or an isolated copy. Tightly coupled or sequential work stays Direct or staged.
3. **Settled scope.** A run cannot ask the user mid-run, so decisions, acceptance, and the branch are settled first (load `intake` when they are not).
4. **Sized up front.** State the expected agent count before launching, and for a large target run a one-directory slice first. Give each agent a chunk of items so the run stays within the host's size guideline, and ask the user before going above it.

Rules for a run:

- **Offer it; start it only after the user opts in.** The host lets an agent start a run only when the user asked for one in their own words ("use a workflow"), typed `ultracode`, has ultracode on for the session, or ran a saved workflow. A task that merely fits does not count. When the fit test passes without that opt-in, tell the user in a few lines what the run would do, the expected agent count, the model tier per stage, and a rough cost, and ask whether to run it. In a non-interactive run, where no answer can come, continue in Delegate mode.
- **The coordinator makes the offer and starts the run.** A worker cannot start agents or workflows; a worker that finds the work fits reports `ASK_WORKFLOW_BLOCKED phase=EXECUTE` with the item count and the reason, and the coordinator makes the offer. A coordinator that already sees the fit skips the worker.
- **Name a model per stage by tier** (`light` for locate and extract, `standard` for edit and verify, `deep` only with a stated reason; raise effort before switching model). A fan-out left on the session model multiplies the most expensive tier.
- **Return schema-shaped results** (path, impact, severity, evidence), not prose, so only the final answer reaches the context.
- **Keep the host's approval prompt.** It shows the phases and the script; never pre-approve or bypass it to start a run.
- **A workflow is EXECUTE and VALIDATE evidence.** Its verifier agents cross-check findings; they do not replace the REVIEW or AUDIT the risk requires, which the coordinator still dispatches once on the final diff.
- **No workflow support:** continue in Delegate mode and say so once.

See `agent-workflows` for the host mechanics, limits, and script patterns.
