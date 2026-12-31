---
name: ask-intake
disable-model-invocation: true
description: "Intake: Grills fuzzy ideas into decisions, scopes the work, and plans multi-file changes. Use when scope is unclear or a plan needs stress-testing."
execution_tier: standard
triggers:
  - brainstorm
  - brainstormen
  - fuzzy idea
  - design tradeoff
  - unsure what to build
  - product direction
  - idee uitwerken
  - ambiguous request
  - unclear scope
  - behavior-changing work
  - fuzzy requirements
  - what should we build
  - wat moeten we bouwen
  - wat moeten we maken
  - best approach
  - how should we approach this
  - not sure where to start
  - start by clarifying
  - start with questions
  - ik weet niet waar te beginnen
  - hoe pakken we dit aan
  - plan
  - plannen
  - multi-file work
  - multi-phase work
  - migration
  - sequencing risk
  - staged refactor
  - stages
  - service by service
  - per service
  - dependency chain
  - sequential steps
  - per laag
  - stap voor stap
  - start planning
  - start with a plan
  - werk voorplannen
  - we moeten dit aanpakken
  - laten we dit doen
  - we moeten
  - laten we
  - pair programming
  - samenwerken
  - samen aanpakken
  - grill me
  - grill this plan
  - stress-test this plan
  - challenge my plan
  - scherp mijn plan
---

# ASK Kickoff

Classify risk and choose lifecycle gates before implementation.

Clarify enough to avoid wrong work, then move. One skill for the full pre-execution phase: design exploration, scope clarification, and execution planning.

## Entry points

**Design exploration** (fuzzy/exploratory):
1. Read existing code, docs, plans, and constraints first.
2. Ask the open questions as one grill round (see Grill rounds); a single open question is just one question. Each carries your recommended answer, so the user can react faster than generating one.
3. Probe for what the user actually wants, not what they think they should want; "whatever you think" or "sounds good" is not a yes — confirm the intent explicitly.
4. Surface assumptions around non-goals, scale, security, and ownership, and turn each into a question or a stated assumption (see Closing intake).
5. Propose 2-3 viable approaches with a recommendation and clear tradeoffs.
6. Once direction is chosen, stop exploring and move toward execution.

**Scope clarification** (ambiguous/behavior-changing):
1. Inspect relevant code, docs, or current behavior first.
2. If task is obvious and local, state the working assumption and start.
3. If ambiguity would change implementation, ask it as a grill round (see Grill rounds); a single open question is a round of one.
4. Focus on: what outcome matters, what is in/out of scope, what must not change, what proof counts as done.
5. Once path is clear, move into execution without extra approval loops.

**Research classification** (facts not yet known):
1. Use `research` for bounded questions answerable through a few relevant local or external sources.
2. Use `deep-research` for interacting unknowns, historical or protocol behavior, local/upstream comparison, competing implementations, conflicting evidence, open-issue investigations, or explicit comprehensive/exhaustive research.
3. Research establishes facts and confidence; return to intake only when those facts affect scope, ownership, or an implementation decision.

**Execution planning** (multi-file/phase):
1. State goal in one or two sentences.
2. List files or areas likely to change. For a substantial new capability, name the existing libraries, components, or references to consider, or that none were looked for yet. For a new application, include small existing apps and put the language choice to the user as a decision with a recommendation, unless it is already fixed.
3. Order work chunks by meaningful progress, not micro-steps.
4. Note key risks. Give every open question an outcome before execution (see Closing intake).
5. **Detect if work splits into dependent stages:**
   - Are there natural service or module boundaries?
   - Are there dependency chains (step B needs the output of step A)?
   - Do complexity and required reasoning differ between steps (some mechanical, some cross-cutting)?
   - If so, plan ordered stages with a tier per stage (light/standard/deep) and a validation gate per stage.
   - Cut the stages as vertical slices, not layers, and sequence wide mechanical refactors as expand, migrate, contract: read `references/slicing.md`.
6. Define validation needed before claiming done. Order it as existing targeted tests, build/lint/static checks, and integration/server tests only where the risk requires them (test budget in `verification`); place only risk-required review and audit gates after that proof. Name the seams the tests will cross: take the highest seam that reaches the behavior, prefer an existing one, and keep the count low (one is ideal). The user confirms the seams before development starts.
7. Skip plan for one or two obvious edits. Use short bullets for normal multi-step work. Fuller plan only when sequencing or coordination risk is high.
8. If repo already has a durable planning or spec system, update that record instead of creating parallel docs. For work that outlasts one reply, or a grill of more than one round, keep the shared plan document (below) in that record.

**Aggressiveness contract** (maximum-result briefs):
1. Classify each evidence-backed candidate as `must`, `should`, `could`, or `explicitly out`.
2. For every deferred `could`, record why it is deferred and the event or evidence that should revisit it.
3. Treat this scope record as definition of done. Do not silently reduce requested evidence-backed scope to the smallest safe patch.
4. For large multi-issue, exhaustive, compatibility-sensitive, or release-sensitive briefs, write the plan artifact and complete plan-check before execution. Delegate independent research tracks through `agent-workflows`.

**Release-gate cost decision** — when planning a release-sensitive change, make the validation and audit cost a stated decision before executing, not a default. Choose the **tier** of the independent audit (a `standard`/general re-audit is enough for a tiny delta; escalate to `deep` only on open cross-cutting invariants or counter-evidence). This decision never waives the audit itself: release-sensitive work still requires an independent audit and release-gate with evidence from a context separate from the implementer — owner-thread verification never substitutes for it. Record the tier choice and its outcome so the next release does not re-pay the same cost. The plan for release-sensitive work must carry a required line `Gate cost: <validation>, <review tier>, <audit tier>, expected cost`; a plan without it fails plan-check.

For significant or release-sensitive work, add a plan-check gate before execution, run by a goldfish: a fresh read-only subagent that gets only the plan path, its base commit, and the files the plan references, never the conversation that produced it. Give it `references/plan-check.md`; self-review by the planner does not count as plan-check. On request ("grill this plan", "review this plan") run it for other work too. A host without subagents records the gate as not independent.

## Asking through the question UI

Every decision intake puts to the user goes through the host's structured question tool when it has one (Claude Code: `AskUserQuestion`), so the user answers by picking, not by typing. Use the numbered text format under Grill rounds only when no such tool exists: another host, a subagent, a headless run.

- **Four per round.** The tool takes up to four questions per call, so a round is at most four questions, most important first. The rest of the frontier waits for the next round, in the text fallback too.
- **Recommended option first.** Give two to four options, each a credible answer with a one-line description of what it implies. Put your recommendation first and end its label with "(Recommended)"; picking it is the grill's "yes". The UI adds an "Other" choice for the user's own words, so never add one yourself.
- **Header and body.** The short header names the decision; the question text carries the context needed to answer it. When the options differ in shape (layouts, schemas, snippets), put the comparison in each option's preview.
- **Pick several from a list** (which findings to keep, which areas are in scope) with the multi-select setting.
- **No credible second option means it is an assumption.** State it in the plan instead of asking.
- **A value only the user holds** (a name, a path, pasted config) cannot be an option; ask that one in plain text.
- **Close with one question:** is this the shared understanding, proceed (Recommended) or adjust.

## Grill rounds

Use when the user asks to be grilled, or when a plan has several open decisions. This is the one way intake asks questions. Treat the plan as a decision tree: each decision unlocks the ones below it.

1. **Ask the next four.** The frontier is every open decision whose prerequisites are already settled. Take the four most important and ask them as one round through the question UI; in the text fallback, number them and follow each with your recommended answer on its own line (`➡️`). A question that depends on another open one waits for a later round, and so does the rest of the frontier.
2. **Word it for "yes".** Phrase each question so that accepting your recommendation is one pick (or one "yes" in text).
3. **Facts are yours, decisions are the user's.** Look up code, config, docs, and earlier decisions instead of asking. Hand a long lookup to a subagent and ask the questions that do not depend on it meanwhile.
4. **Stress-test with scenarios.** When a question is about how concepts relate or where a boundary lies, invent a concrete case that probes the edge (a partial cancellation, a retry after a timeout) and ask what should happen. Check the user's claim against the code and surface any contradiction instead of choosing silently.
5. **Give them something to react to when talk runs out.** Some questions cannot be settled by discussion: how a screen should feel, one page or three. When a question needs a thing to look at, stop asking and build the cheapest throwaway (an outline, a stub, a sketch, a one-file page). Let the user react, then continue from their one-line answer. Mark it throwaway.
6. **Guard against nodding.** If every answer in a round is your recommendation, pick the one decision that costs the most to get wrong, state its downside, and confirm it once more before moving on.
7. **Write the status, then go again.** After each round, record what settled before asking anything else, then recompute the frontier (the answers reshape the tree) and ask the next four. The session is done when the frontier is empty, nothing is silently assumed, and the user confirms the shared understanding. Do not act before that.

Rounds are not capped in number, only in size. A session that keeps growing means the scope is too large: split it and grill each part. The user can wrap up at any time; every branch still open then gets an outcome from Closing intake.

**Stateful or stateless.** With a working repository and a code subject, keep `GLOSSARY.md` and decision records current as each decision settles. Once the grill passes one round, or the work outlasts one reply, also write the status of every round into the shared plan document; a single clarifying round creates no plan file. With no repository, or a subject that is not software (a decision, a text, a business case), write no files: after each round restate the decisions so far in a few lines in the conversation, and close with the full recap.

## Shared plan document

For a grill that takes more than one round, or work that outlasts one reply (several sessions, a hand-off), keep one plan document that the grill writes into after every round, not afterwards. It is the status: a fresh session can resume from it. Write it to `plans/<slug>.md`. When the repository keeps its plans elsewhere, use that location and make sure the root `.ask.json` lists it (`{"plans": ["docs/*-plan.md"]}`), so the status overview finds the plan. Sections:

- **Destination**: what reaching the end looks like, in one or two lines. It fixes the scope.
- **Decisions so far**: one line per settled decision, with its gist and a link to where it lives (a decision record, a glossary entry, the code). The document indexes decisions and never restates them.
- **Open questions**: the sharp questions still waiting for a round, most important first. Asked ones move to Decisions so far once answered.
- **Not yet specified**: in-scope questions that are not sharp enough to ask yet. The test is whether you can state the question precisely, not whether you can answer it. An answer that sharpens one moves it to Open questions.
- **Out of scope**: work consciously ruled out of this effort, with the reason. It returns only if the destination is redrawn.
- **Checklist**: the work items as checkboxes, grouped by slice. Each names the file or area, the change, and the check that proves it. For a behavior change, add one acceptance line saying what the user can see or do afterwards, and name the test seams. The checklist replaces a separate spec.

**Status format.** Start the plan with optional frontmatter, so a status overview can read it:

```
---
status: active   # active | done | parked
branch: <branch>
base: <commit sha the plan was written against>
issues: 211, 212                 # optional
issues_seen: <UTC time, ISO>     # optional
---
```

When the work comes from an issue, link it in `issues`: a number for an issue in the `origin` repository, a full `https://` URL for any other repository or tracker, separated by commas. Link ten at most; for more, link their parent issue. The issue owns the request, status, priority, and owner; the plan owns the approach, checklist, and gates, and never copies the issue's status. `issues_seen` is the time just before you last read the issues; set it only once the plan matches them, never while a change is still an open question. With more than one issue, name the issue in each slice heading (`### Slice 1: check replies (issue 211)`); a slice without one belongs to the whole plan. Small work needs no plan and no link.

Write work items as Markdown checkboxes (`- [ ]` / `- [x]`, any depth). An optional `## Gate ledger` table with columns `Gate | Result | By | Diff` records each gate once. A plan without frontmatter still works; its status is unknown, so it is listed but not shown as active.

At the start of work, mirror the active plan into the host's native task list with one row per slice or phase (about ten rows at most), so the user can follow progress; the fine-grained checkboxes stay in the plan file. When an item is done, tick it in the plan file, and tick the slice row in the same step once its last item is done.

Refer to a decision by its title, never by a bare number.

## Interface and design work

When the work touches an interface, screen, layout, visual design, UX flow, or UI copy, consult the host's own design skills before proposing approaches or asking the design questions.

1. Look in the host's skill list for design and UI skills. Claude Code ships them as the `design:` skills (for example `design-critique`, `accessibility-review`, `ux-copy`, `design-system`, `design-handoff`, `user-research`). If none are listed, say so and continue.
2. Load each one that matches a concern in the request through the host's skill mechanism (the Skill tool in Claude Code). They are host skills, not ASK leaves, so the Skill tool is the right way to load them. Pick by concern; do not load them all.
3. Let their findings shape the grill questions and the approaches, and record in the plan which host skill informed which decision.
4. Hand execution to `design`, and run `design-review` on the result before showing it.

Done means every interface concern in the request has a loaded host skill or a stated reason none applies.

## Closing intake

Intake ends with no open question left. Before execution starts, give every question raised an outcome, whether it sits in the plan document or only in the conversation:

- **Answered:** the user decided it. "Whatever you think" or silence is not an answer.
- **Looked up:** you found the fact in code, config, docs, or research. A result too weak to decide on becomes Assumed or Blocking.
- **Assumed:** only when the choice is low-risk and cheap to reverse. State it and what would prove it wrong.
- **Blocking:** a choice that is hard to reverse, or that changes security, data handling, a public contract, or user-visible behavior, is never assumed. Ask it again; if nobody can answer now (a subagent, a headless run), report the work as blocked on it and do not start what depends on it.
- **Later slice:** only for a question that just a later slice needs. Name the slice and ask before that slice starts.

When the user wraps up or the grill stops, everything left under Open questions and Not yet specified gets one of these outcomes too. End with one line, `Open questions: none` (or `Open questions: <n> blocking`), then list the assumptions. Done means every raised question has an outcome and that line is true.

## Shared language and decisions

Read `references/domain-language.md` when a plan introduces or contradicts domain terms, or when a decision is hard to reverse, surprising without context, and the result of a real trade-off. It covers the lazy `GLOSSARY.md` and ADR files; write them only when that bar is met, and in the same moment the term or decision settles.

## Resuming from a summary

A checkpoint or compaction summary can look like an uninterrupted session, but it does not restore skill instructions, and its claims about skill use are historical. Before editing in a resumed substantial task:

1. Re-check the current request against the routing table and skill triggers.
2. Read the matching workflow skills again in this session (`intake`, `develop`, plus `verification` and `code-review` for the gates ahead).
3. Compare the durable plan and gate ledger with the repository state (`git status`, the diff identity) before the first edit.

## Pair programming flow

When the user is actively pairing (discussing approach, reviewing, directing),
the default flow is:

1. **Plan**: write a structured plan covering:
   - Which files change and why
   - Approach / algorithm / architecture
   - Risks and backward compatibility
   - Definition of done
2. **Present**: show the plan to the user, then ask for explicit approval through the question UI
3. **Implement**: only after "yes" start coding

Close every question as Closing intake describes.
Do not start coding while any question is open or blocking.
Do not stop for approval at every milestone when scope is unchanged and the path is
clear — the initial plan already covers the full scope.

## Use with

- `develop` once the path is clear and execution can begin
- `design` once the direction for interface work is chosen
- `research` for bounded fact-finding before a decision
- `deep-research` for autonomous multi-source investigation before scope or implementation
- `session-review` when intake reveals missing skills or routing gaps worth tracking

## Avoid

- Mandatory requirements documents for trivial work
- Endless questioning after direction is already clear
- Ending a grill because a round count was reached while branches are still open
- Writing glossary or decision files for a grill about something that is not code
- Creating parallel planning trees when the repo already has one
- Turning assumptions into facts without saying so
- Leaving a question in the plan with no outcome and starting anyway
- Assuming a hard-to-reverse choice because the user did not answer
- Freezing a plan that is clearly wrong after investigation
- Silently dropping evidence-backed scope requested by the brief
