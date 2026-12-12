#!/usr/bin/env node

// Drive the OpenCode router plugin through scripted hook sequences and assert
// the exact nudge behavior (decision-tree audit, auto-match, blocked-tool hint,
// needsCodeReview / needsDesignReview set-and-clear paths). Exits non-zero on
// any failure so CI catches routing regressions without a manual session test.

const {
  COMPLETION_PHRASES,
  buildRoutingStatus,
  buildExecutionProfile,
  getSessionState,
  loadSkills,
  routingHintLines,
} = require("../core/router-core")

const path = require("node:path")
// Import specifiers must be file URLs on Windows, where an absolute path starts with a drive letter.
const PLUGIN_PATH = require("node:url").pathToFileURL(path.resolve(__dirname, "..", "plugins", "agent-skills-router.mjs")).href
const SKILLS_PATH = path.resolve(__dirname, "..", "skills")

let failedChecks = 0

// Record one assertion result and keep going so a run reports every failure.
function check(label, condition, detail) {
  if (condition) {
    console.log(`OK: ${label}`)
    return
  }

  failedChecks += 1
  console.error(`FAIL: ${label}${detail ? ` — ${detail}` : ""}`)
}

// Delegation stays conditional: a light skill with `auto` must not be turned into a subagent preference.
// Load the real skills and assert the profile the router would inject.
async function checkWorkflowsDelegation() {
  const skills = await loadSkills([SKILLS_PATH])
  // Pick the coordinator skill by its bare name.
  const workflowsSkill = skills.find((skill) => skill.name === "agent-workflows")
  const mode = buildExecutionProfile(workflowsSkill, "coordinate parallel agents").delegationMode
  check("agent-workflows profile keeps delegation on auto", mode === "auto", mode)
}

// Record a router load by simulating a successful read of the selected ASK file.
function readSkill(plugin, skill, sessionID) {
  return plugin["tool.execute.after"](
    { tool: "read", status: "completed", sessionID, path: path.join(SKILLS_PATH, `ask-${skill}`, "SKILL.md") },
    { content: `# ASK ${skill}` },
  )
}

// Advance one edited workflow through its required pre-review gates.
async function completeValidation(plugin, generation) {
  const diff = `HEAD:edit-${generation}`
  for (const phase of ["INTAKE", "PLAN", "PLAN_CHECK", "EXECUTE", "VALIDATE"]) {
    await plugin["tool.execute.after"]({ tool: "task" }, { output: `ASK_WORKFLOW_PASS phase=${phase} diff=${diff}` })
  }
}

// Run this script's complete validation workflow.
async function main() {
  await checkWorkflowsDelegation()
  process.env.ASK_SKILLS_DIR = SKILLS_PATH
  const { AgentSkillsRouter } = await import(PLUGIN_PATH)
  const plugin = await AgentSkillsRouter()
  await plugin.event({ event: { type: "session.created", properties: { info: { id: "default" } } } })

  // Fresh session: first prompt injects the skill catalog audit plus decision tree.
  const auditAppend = await plugin["tui.prompt.append"]({ prompt: "start hier" })
  const auditText = auditAppend?.append || ""
  check("first prompt contains session audit header", auditText.includes("FIRST ACTION: scan the decision tree"))
  check("first prompt contains kit overview", auditText.includes("╌ Agent Skills Kit ╌"))
  check("first prompt exposes combined review status", auditText.includes("Workflow: PLAN | risk=normal | review=combined"))

  // Later prompts keep live obligations but omit the static decision-tree rows.
  const compactAppend = await plugin["tui.prompt.append"]({ prompt: "continue implementation" })
  const compactText = compactAppend?.append || ""
  check("follow-up prompt contains compact kit status", compactText.includes("╌ Agent Skills Kit ╌"))
  check("follow-up prompt does not mark unloaded fallback active", !compactText.includes("Active: develop"))
  check("follow-up prompt omits decision-tree rows", !compactText.includes("Deep research complex, contested, high-stakes questions"))

  // Blocked-tool guard: bash before any skill load returns the derived hint rows.
  const blocked = await plugin["tool.execute.before"]({ tool: "bash" })
  const blockedError = typeof blocked?.tool_error === "string" ? blocked.tool_error : ""
  check("blocked-tool message asks for a routed file read", blockedError.includes("Read the routed ASK file first"))
  const expectedHint = routingHintLines().join("\n")
  check(
    "blocked-tool hint matches routingHintLines() exactly",
    blockedError.endsWith(expectedHint),
    `expected suffix:\n${expectedHint}`,
  )

  // Auto-match nudge: a debugging-shaped prompt proposes the matching skill.
  const matchAppend = await plugin["tui.prompt.append"]({ prompt: "fix this bug in the parser" })
  check(
    "auto-match nudge proposes debugging",
    (matchAppend?.append || "").includes("Match: debugging"),
  )
  check(
    "route match is not shown as active before skill load",
    !(matchAppend?.append || "").includes("Active: debugging"),
  )
  const { buildCompactSkillOverview } = require("../core/router-core")
  check(
    "loaded skill stays active after route changes",
    buildCompactSkillOverview({
      loadedSkills: ["debugging"],
      matchedSkills: [{ name: "develop" }],
      executionProfile: null,
      interactionCountSinceSkillLoad: 0,
    }).includes("Active: debugging"),
  )
  const deepResearchAppend = await plugin["tui.prompt.append"]({ prompt: "perform exhaustive research and compare against upstream" })
  check(
    "auto-match nudge proposes deep-research",
    (deepResearchAppend?.append || "").includes("Match: deep-research"),
  )
  const releaseAppend = await plugin["tui.prompt.append"]({ prompt: "prepare release candidate" })
  check(
    "release prompt exposes release-sensitive lifecycle",
    (releaseAppend?.append || "").includes("risk=release-sensitive")
      && (releaseAppend?.append || "").includes("RELEASE_GATE")
      && !(releaseAppend?.append || "").includes("Deep research complex, contested, high-stakes questions"),
  )

  // Explicit small fixes should be validated without creating review debt.
  const smallPlugin = await (await import(PLUGIN_PATH)).AgentSkillsRouter()
  await smallPlugin.event({ event: { type: "session.created", properties: { info: { id: "small-edit" } } } })
  const smallPrompt = await smallPlugin["tui.prompt.append"]({
    sessionID: "small-edit",
    prompt: "small local bug fix in parser",
  })
  await smallPlugin["tool.execute.after"](
    { tool: "skill", sessionID: "small-edit" },
    { args: { name: "debugging" } },
  )
  await smallPlugin["tool.execute.before"]({ tool: "edit", sessionID: "small-edit", diffIdentity: "HEAD" })
  await smallPlugin["tool.execute.after"]({ tool: "edit", sessionID: "small-edit" }, {})
  const smallEditFollowUp = await smallPlugin["tui.prompt.append"]({
    sessionID: "small-edit",
    prompt: "continue",
  })
  const smallWorkflowText = smallEditFollowUp?.append || ""
  check("small local fix exposes only execute and validate gates",
    (smallPrompt?.append || "").includes("risk=small | review=none")
      && (smallPrompt?.append || "").includes("TODO:EXECUTE TODO:VALIDATE")
      && !(smallPrompt?.append || "").includes("TODO:REVIEW"))
  check("small local code edit creates no review nudge",
    !smallWorkflowText.includes("Code edited")
      && !smallWorkflowText.split(path.sep).join("/").includes("ask-code-review/SKILL.md"))

  // Interaction guard: use a fresh plugin so unrelated routing assertions do
  // not change the exact interaction count this check is proving.
  const guardPlugin = await (await import(PLUGIN_PATH)).AgentSkillsRouter()
  await guardPlugin.event({ event: { type: "session.created", properties: { info: { id: "default" } } } })
  await guardPlugin["tui.prompt.append"]({ prompt: "guard start" })
  for (let interaction = 0; interaction < 3; interaction += 1) {
    const append = await guardPlugin["tui.prompt.append"]({ prompt: `routine interaction ${interaction}` })
    check(
      `interaction guard stays quiet before five actions (${interaction + 2})`,
      !(append?.append || "").includes("Working through 5 actions"),
    )
  }
  const guardAppend = await guardPlugin["tui.prompt.append"]({ prompt: "fifth routine interaction" })
  check(
    "interaction guard uses five actions without tools",
    (guardAppend?.append || "").includes("Working through 5 actions"),
  )

  // A successful router-directed file read resets the interaction guard.
  await readSkill(guardPlugin, "develop")
  const afterSkillLoad = await guardPlugin["tui.prompt.append"]({ prompt: "reset check" })
  check(
    "skill load resets interaction guard",
    !(afterSkillLoad?.append || "").includes("Working through 5 actions"),
  )
  await guardPlugin["tool.execute.after"]({ tool: "skill" }, { args: { name: "write-skill" } })
  const openCodeStatus = getSessionState(new Map(), "missing")
  const emptyStatus = buildRoutingStatus(null, openCodeStatus)
  check("empty session routing state is safe", emptyStatus.activeSkills.length === 0
    && openCodeStatus.workflow === null && !("confidence" in emptyStatus))

  // Read an ASK workflow so the guarded native patch tool reaches edit tracking.
  await readSkill(plugin, "develop")
  // Code-edit tracking: OpenCode V2's patch tool sets the code-review nudge.
  await plugin["tool.execute.before"]({ tool: "patch", diffIdentity: "HEAD" })
  await plugin["tool.execute.after"]({ tool: "patch" }, {})
  const afterEdit = await plugin["tui.prompt.append"]({ prompt: "volgende stap" })
  check(
    "code edit sets code-review nudge",
    (afterEdit?.append || "").split(path.sep).join("/").includes("ask-code-review/SKILL.md"),
  )

  // Design gate: reading design arms the design-review nudge until it is read.
  await readSkill(plugin, "design")
  const afterDesign = await plugin["tui.prompt.append"]({ prompt: "check de pagina" })
  check(
    "design load sets design-review nudge",
    (afterDesign?.append || "").split(path.sep).join("/").includes("ask-design-review/SKILL.md"),
  )
  await readSkill(plugin, "design-review")
  const afterDesignReview = await plugin["tui.prompt.append"]({ prompt: "check de pagina" })
  check(
    "design-review load clears design-review nudge",
    !(afterDesignReview?.append || "").includes("Design produced"),
  )

  await readSkill(plugin, "code-review")
  const afterReviewLoad = await plugin["tui.prompt.append"]({ prompt: "review loaded" })
  check("code-review load does not falsely clear debt", (afterReviewLoad?.append || "").includes("Code edited"))

  // Completion wording does not replace an actual review.
  const completionWord = COMPLETION_PHRASES[0]
  await plugin["tool.execute.before"]({ tool: "write", diffIdentity: "HEAD" })
  await plugin["tool.execute.after"]({ tool: "write" }, {})
  const beforeCompletion = await plugin["tui.prompt.append"]({ prompt: "nog een ding" })
  check(
    "second edit keeps code-review nudge armed",
    (beforeCompletion?.append || "").split(path.sep).join("/").includes("ask-code-review/SKILL.md"),
  )
  const afterCompletion = await plugin["tui.prompt.append"]({ prompt: `ik ben ${completionWord}` })
  const postCompletion = await plugin["tui.prompt.append"]({ prompt: "en nu verder" })
  const completionText = postCompletion?.append || ""
  check(
    "completion phrase keeps code-review nudge armed",
    completionText.includes("Code edited"),
  )

  // User text quoting a marker cannot clear review debt.
  await plugin["tool.execute.before"]({ tool: "edit", diffIdentity: "HEAD" })
  await plugin["tool.execute.after"]({ tool: "edit" }, {})
  const markerQuote = await plugin["tui.prompt.append"]({ prompt: "documentation quotes ASK_REVIEW_COMPLETE" })
  check(
    "user marker quote does not clear code-review nudge",
    (markerQuote?.append || "").includes("Code edited"),
  )
  await completeValidation(plugin, 3)
  await plugin["tool.execute.after"]({ tool: "task" }, { output: "ASK_WORKFLOW_PASS phase=REVIEW diff=HEAD:edit-3\nreview-generation: 3\nreview-scope: REVIEW\nreview-reference: HEAD\nreview-completed-at: 2026-09-16T12:00:00Z\nreview-result: PASS\nASK_REVIEW_COMPLETE" })
  const delegatedReviewFollowUp = await plugin["tui.prompt.append"]({ prompt: "review handoff completed" })
  check("delegated review completion clears code-review nudge", !(delegatedReviewFollowUp?.append || "").includes("Code edited"))
  await plugin["tool.execute.before"]({ tool: "edit", diffIdentity: "HEAD" })
  await plugin["tool.execute.after"]({ tool: "edit" }, {})
  await completeValidation(plugin, 4)
  await plugin["tool.execute.after"](
    { tool: "task" },
    { output: "ASK_WORKFLOW_PASS phase=REVIEW diff=HEAD:edit-4\nreview-generation: 4\nreview-scope: REVIEW\nreview-reference: HEAD\nreview-completed-at: 2026-09-16T12:00:00Z\nreview-result: PASS\nASK_REVIEW_COMPLETE" },
  )
  const combinedReviewFollowUp = await plugin["tui.prompt.append"]({ prompt: "combined review handoff completed" })
  check("combined review evidence and marker clear code-review nudge", !(combinedReviewFollowUp?.append || "").includes("Code edited"))
  await plugin["tool.execute.before"]({ tool: "edit", diffIdentity: "HEAD" })
  await plugin["tool.execute.after"]({ tool: "edit" }, {})
  await completeValidation(plugin, 5)
  await plugin["tool.execute.after"](
    { tool: "task" },
    { output: "ASK_WORKFLOW_FINDINGS phase=REVIEW diff=HEAD:edit-5\nreview-generation: 5\nreview-scope: REVIEW\nreview-reference: HEAD\nreview-completed-at: 2026-09-16T12:00:00Z\nreview-result: PASS\nASK_REVIEW_COMPLETE" },
  )
  const failedReviewFollowUp = await plugin["tui.prompt.append"]({ prompt: "review has findings" })
  check("non-passing review marker keeps code-review nudge armed", (failedReviewFollowUp?.append || "").includes("Code edited"))
  await completeValidation(plugin, 6)
  await plugin["tool.execute.after"]({ tool: "task" }, { output: "ASK_WORKFLOW_PASS phase=AUDIT diff=HEAD:edit-6\nreview-generation: 6\nreview-scope: REVIEW\nreview-reference: HEAD\nreview-completed-at: 2026-09-16T12:00:00Z\nreview-result: PASS\nASK_REVIEW_COMPLETE" })
  const auditScopeFollowUp = await plugin["tui.prompt.append"]({ prompt: "audit scope check" })
  check("audit with non-final scope keeps code-review nudge armed", (auditScopeFollowUp?.append || "").includes("Code edited"))
  await plugin["tool.execute.after"]({ tool: "task" }, { output: "ASK_WORKFLOW_PASS phase=ITERATE diff=HEAD:edit-5" })
  await completeValidation(plugin, 5)
  await plugin["tool.execute.after"]({ tool: "task" }, { output: "ASK_WORKFLOW_PASS phase=REVIEW diff=HEAD:edit-5\nreview-generation: 5\nreview-scope: REVIEW\nreview-reference: HEAD\nreview-completed-at: 2026-09-16T12:00:00Z\nreview-result: PASS\nASK_REVIEW_COMPLETE" })
  await plugin["tool.execute.after"]({ tool: "task" }, { output: "ASK_WORKFLOW_PASS phase=AUDIT diff=HEAD:edit-5\nreview-generation: 5\nreview-scope: final-diff\nreview-reference: HEAD\nreview-completed-at: 2026-09-16T12:00:00Z\nreview-result: PASS\nASK_REVIEW_COMPLETE" })
  const finalDiffAuditFollowUp = await plugin["tui.prompt.append"]({ prompt: "final diff audit completed" })
  check("audit of final diff clears code-review nudge", !(finalDiffAuditFollowUp?.append || "").includes("Code edited"))
  await plugin["tool.execute.before"]({ tool: "edit", diffIdentity: "HEAD" })
  await plugin["tool.execute.after"]({ tool: "edit" }, {})
  const editAfterDelegatedReview = await plugin["tui.prompt.append"]({ prompt: "new edit after delegated review" })
  check(
    "edit after delegated review re-arms code-review nudge",
    (editAfterDelegatedReview?.append || "").includes("Code edited"),
  )

  // Loading session-review files the improvement, so the capture hint clears.
  await readSkill(plugin, "session-review")
  const afterSessionReview = await plugin["tui.prompt.append"]({ prompt: "en nu verder" })
  check(
    "session-review load clears improvement hint",
    !(afterSessionReview?.append || "").split(path.sep).join("/").includes("ask-session-review/SKILL.md"),
  )

  const panelPlugin = await AgentSkillsRouter()
  await panelPlugin.event({ event: { type: "session.created", properties: { info: { id: "panel-session" } } } })
  const emptyPanelMetadata = { askKit: panelPlugin.status({ sessionID: "panel-session" }) }
   check("new session persists neutral sidebar state without a predicted route", emptyPanelMetadata?.askKit?.activeSkills?.length === 0
      && !("workflow" in emptyPanelMetadata.askKit) && emptyPanelMetadata.askKit?.pending?.length === 0)
  await panelPlugin["tui.prompt.append"]({ sessionID: "panel-session", prompt: "fix this bug in the parser" })
  const panelMetadata = { preserved: true, askKit: panelPlugin.status({ sessionID: "panel-session" }) }
  check("route matches stay out of the canonical sidebar status", panelMetadata?.preserved === true
    && panelMetadata.askKit?.activeSkills?.length === 0
    && !("workflow" in panelMetadata.askKit))
  await panelPlugin["chat.message"](
    { sessionID: "panel-session" },
    { message: { role: "user" }, parts: [{ type: "text", text: "brainstorm this feature" }] },
  )
  const chatMetadata = { askKit: panelPlugin.status({ sessionID: "panel-session" }) }
  check("chat.message keeps unmatched skills out of the sidebar", chatMetadata?.askKit?.activeSkills?.length === 0)

  if (failedChecks > 0) {
    console.error(`\n${failedChecks} nudge check(s) failed.`)
    process.exitCode = 1
    return
  }

  console.log("\nAll router nudge checks passed.")
}

// Handle the local asynchronous failure.
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
