#!/usr/bin/env node

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")

const { DECISION_ASK, DECISION_DENY, evaluateGitCommand, needsCurrentBranch, resolveGuardMode } = require("../core/git-guard")
const {
  SKILL_CODE_REVIEW,
  SKILL_DEVELOP,
  SKILL_TEXT_WRITING,
  TEST_POLICY,
  buildWorkflowState,
  cascadeRoute,
  createEmptySessionState,
  isProseFilePath,
  isMechanicalEditPath,
  matchingPhrases,
  parseWorkflowEvidence,
  loadSkills,
  askSkillFileRef,
  askSkillNameFromPath,
  askSkillsRoot,
  skillReadAction: routerSkillReadAction,
  reviewNudgeLines,
  routingHintLines,
  unique,
  workflowRequiresReview,
} = require("../core/router-core")

const { activePlanLine, listPlans } = require("./plan-status")

const PLUGIN_ROOT = path.resolve(__dirname, "..")
const SKILLS_ROOT = path.join(PLUGIN_ROOT, "skills")
const WORKFLOW_RULES_PATH = path.join(PLUGIN_ROOT, "rules", "workflow.md")
const RULES_MARKER = "<!-- agent-skills-kit:managed -->"
const MAX_HINT_SKILLS = 4
// Workflow skills that may run in the Sonnet ask-worker. Excluded: intake (it asks the user
// questions a subagent cannot answer), and deep-research (tier deep, multi-source, expects its own subagents).
const WORKER_SKILL_NAMES = new Set(["develop", "debugging", "research", "improve", "verification", "observability", "design"])
const STATE_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000
// Section headings the compact instructions in rules/workflow.md ask the summary to carry.
const COMPACT_SECTIONS = ["Objective", "Requirements", "Decisions", "Work State", "Next Move", "Relevant Files", "Important Context"]
const LEDGER_MAX_FILES = 15
const LEDGER_MAX_PLANS = 3
const REVIEW_CLOSE_HINT = "  Close it with an independent reviewer/auditor report ending `ASK_WORKFLOW_PASS phase=REVIEW diff=<ref>` (or `phase=AUDIT`), or by reading the code-review skill; a later edit re-arms it."

// Read the hook payload without making malformed input fatal to the agent session.
async function readInput() {
  let input = ""
  process.stdin.setEncoding("utf8")
  for await (const chunk of process.stdin) input += chunk

  if (!input.trim()) return {}

  try {
    const payload = JSON.parse(input)
    // A JSON null, array, or scalar carries no hook fields; treat it as an empty payload.
    return payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {}
  } catch {
    return {}
  }
}

// Resolve the submitted prompt across the payload shapes of Claude Code and VS Code.
function readPrompt(payload) {
  for (const key of ["prompt", "user_input", "message"]) {
    if (typeof payload[key] === "string" && payload[key].trim()) return payload[key].trim()
  }
  return ""
}

// Resolve the session identifier so per-session state never leaks between sessions.
function readSessionId(payload) {
  const sessionId = payload.session_id || payload.sessionID
  return typeof sessionId === "string" && sessionId.trim() ? sessionId.trim() : "hook-session"
}

// Choose a private state directory, preferring the plugin data directory over a per-user cache (never shared /tmp).
function stateDirectory() {
  return process.env.CLAUDE_PLUGIN_DATA
    ? path.join(process.env.CLAUDE_PLUGIN_DATA, "sessions")
    : path.join(os.homedir(), ".cache", "agent-skills-kit", "sessions")
}

// Build the state file path for one session with a filesystem-safe name.
function statePath(sessionId) {
  return path.join(stateDirectory(), `${sessionId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80)}.json`)
}

// Load the persisted session state, returning an empty object when none exists or it is unreadable.
function loadState(sessionId) {
  try {
    const state = JSON.parse(fs.readFileSync(statePath(sessionId), "utf8"))
    // A state file holding null, an array, or a scalar carries nothing usable; treat it as empty.
    return state && typeof state === "object" && !Array.isArray(state) ? state : {}
  } catch {
    return {}
  }
}

// Persist session state best-effort; a failed write must never break the session.
function saveState(sessionId, state) {
  try {
    fs.mkdirSync(stateDirectory(), { recursive: true, mode: 0o700 })
    fs.writeFileSync(statePath(sessionId), JSON.stringify(state), { mode: 0o600 })
  } catch {
    // State is advisory; ignore write failures.
  }
}

// Drop session state files that have not been touched for two weeks.
function pruneStates() {
  try {
    const cutoff = Date.now() - STATE_MAX_AGE_MS
    for (const fileName of fs.readdirSync(stateDirectory())) {
      const filePath = path.join(stateDirectory(), fileName)
      if (fs.statSync(filePath).mtimeMs < cutoff) fs.rmSync(filePath, { force: true })
    }
  } catch {
    // Pruning is housekeeping only.
  }
}

// Resolve the SKILL.md a Read should target: the shared install when present, otherwise the copy bundled
// with the plugin, so a plugin-only Claude Code install works without `~/.agents/skills`.
function skillFilePath(skillName) {
  const sharedFile = path.join(askSkillsRoot(), `ask-${skillName}`, "SKILL.md")
  return fs.existsSync(sharedFile) ? askSkillFileRef(skillName) : path.join(SKILLS_ROOT, `ask-${skillName}`, "SKILL.md")
}

// Render the exact file-read action for one skill, pointing at whichever copy exists.
function skillReadAction(skillName) {
  return routerSkillReadAction(skillName, skillFilePath(skillName))
}

// Render a routing-table line with a direct path to the selected skill file.
function toAskIdLine(line) {
  // Swap the trailing skill name for its file-read action.
  return line.replace(/→ ([a-z][a-z-]*)$/, (_match, skillName) => `→ ${skillReadAction(skillName)}`)
}

// Read the workflow mandate unless the installer already wrote it into the user's Claude rules.
function readWorkflowMandate() {
  const configDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude")
  try {
    const installedRules = fs.readFileSync(path.join(configDir, "rules", "agent-skills-kit.md"), "utf8")
    if (installedRules.includes(RULES_MARKER)) return ""
  } catch {
    // No installed rules; fall through to the bundled mandate.
  }
  try {
    return fs.readFileSync(WORKFLOW_RULES_PATH, "utf8").trim()
  } catch {
    return ""
  }
}

// Build the routing table shared by the main session and subagents, which do not inherit session context.
function routingContextLines() {
  return [
    "ASK workflow skills are router-only. Select the most specific route, then use Read on the SKILL.md path shown for it; never invoke an ASK leaf through the native Skill tool. Use `ask-develop` only when nothing more specific matches.",
    "Routing table:",
    ...routingHintLines().map(toAskIdLine),
  ]
}

// Build compact session guidance; the native skill listing already carries every description, so it is not repeated.
function buildSessionContext() {
  const mandate = readWorkflowMandate()
  return [
    ...routingContextLines(),
    `After code edits, complete risk-appropriate validation first; ${skillReadAction(SKILL_CODE_REVIEW)} only when the workflow includes a REVIEW gate.`,
    "Cost-aware option: a bounded mechanical chore (version bump, changelog, release prep) can go to a cheap subagent when the host allows it and that saves main context; otherwise do it directly.",
    mandate ? `Workflow mandate:\n${mandate}` : "",
  ].filter(Boolean).join("\n")
}

// Describe the workflow risk, its gates, and the test budget once per risk change.
function workflowLine(workflow) {
  const gates = (workflow.requiredPhases || []).join(" → ")
  return `Workflow risk=${workflow.risk}; gates: ${gates}; tests: ${TEST_POLICY[workflow.risk] || TEST_POLICY.normal}.`
}

// Tell whether the prompt hits one of the develop skill's own frontmatter triggers.
function developTriggerFired(prompt, skills) {
  // Find the develop skill among the loaded skills.
  const develop = skills.find((skill) => skill.name === SKILL_DEVELOP)
  return Boolean(develop) && matchingPhrases(prompt, develop.triggers || []).length > 0
}

// Render one line on where matched workflow skills run: inline on a Sonnet or Opus session, the Sonnet worker
// from a Haiku session or for large or parallel work; empty when none of them is a worker skill.
function workerDelegationLine(skillNames) {
  const workers = skillNames.filter(isWorkerSkill)
  if (workers.length === 0) return ""
  return `Model routing: on a Sonnet or Opus session run ${workers.map(toNativeSkillId).join(", ")} inline at the session effort; delegate to the ask-worker agent with model "sonnet" from a Haiku session or for large or parallel work. Keep replies to the user on the session model.`
}

// Tell whether a bare skill name may be delegated to the Sonnet worker.
function isWorkerSkill(skillName) {
  return WORKER_SKILL_NAMES.has(skillName)
}

// Prefix a bare skill name with ask- to form its native id.
function toNativeSkillId(skillName) {
  return `ask-${skillName}`
}

// Build the routing and lifecycle hints for one prompt and return them with the next state.
function buildPromptHint(prompt, skills, state) {
  if (!prompt || prompt.startsWith("/")) return { text: "", state }

  const workflow = buildWorkflowState(prompt, { workflow: state.workflow })
  const sessionState = {
    ...createEmptySessionState(),
    needsCodeReview: Boolean(state.needsCodeReview) && workflowRequiresReview(workflow),
  }
  const route = cascadeRoute(prompt, skills, sessionState)
  // Collect the matched skill names without duplicates.
  const names = unique(route.matchedSkills.map((skill) => skill.name))
  // Keep the fallback develop route only when one of its own triggers fired; a bare fallback is not a signal.
  const specificNames = names.filter((name) => name !== SKILL_DEVELOP || developTriggerFired(prompt, skills)).slice(0, MAX_HINT_SKILLS)

  const lines = []
  if (specificNames.length > 0) {
    const profile = route.executionProfile
    const profileText = profile ? ` Execution profile: ${profile.executionTier}/${profile.delegationMode}.` : ""
    // Prefix each matched skill name with ask- to form its native id.
    lines.push(`Agent Skills Kit routing suggests: ${specificNames.map((name) => `ask-${name}`).join(", ")}.${profileText}`)
    // A question gets an answer, not a write-capable worker, so the delegation line is skipped for plain questions.
    const delegation = prompt.endsWith("?") ? "" : workerDelegationLine(specificNames)
    if (delegation) lines.push(delegation)
  }
  // A plain question with no routed skill does not start a workflow, so its gates would only be noise.
  const isPlainQuestion = specificNames.length === 0 && prompt.endsWith("?")
  const announcesRisk = Boolean(workflow) && !isPlainQuestion && state.announcedRisk !== workflow.risk
  if (announcesRisk) lines.push(workflowLine(workflow))
  // Point review nudges at the router-only ASK files rather than hidden skill commands.
  const nudges = reviewNudgeLines(sessionState, skillReadAction)
  lines.push(...nudges)
  // Say how to close the review gate once per arming, so the reminder stops costing tokens on later prompts.
  const showsCloseHint = sessionState.needsCodeReview && nudges.length > 0 && !state.reviewHintShown
  if (showsCloseHint) lines.push(REVIEW_CLOSE_HINT)

  return {
    text: lines.join("\n"),
    state: {
      ...state,
      workflow,
      announcedRisk: announcesRisk ? workflow.risk : state.announcedRisk,
      reviewHintShown: Boolean(state.reviewHintShown) || showsCloseHint,
    },
  }
}

// Wrap hook context in the event-specific JSON shape Claude Code feeds to the model; a systemMessage is also shown to the user.
function buildHookOutput(eventName, additionalContext, systemMessage = "") {
  const output = { hookSpecificOutput: { hookEventName: eventName, additionalContext } }
  return JSON.stringify(systemMessage ? { ...output, systemMessage } : output)
}

// Read the skill id a Skill tool call loaded, across the input shapes hosts use.
// Claude Code reports plugin skills as `<plugin>:<skill>` (for example `agent-skills-kit:ask-code-review`),
// so any `<namespace>:` prefix is dropped to compare against the bare native id.
function readLoadedSkill(payload) {
  const input = payload.tool_input || {}
  return String(input.skill || input.name || input.command || "").trim().split(":").pop()
}

// Recognize only a successful read of a canonical ASK skill file under a trusted skill root.
function readLoadedSkillFile(payload) {
  const input = payload.tool_input || {}
  const skillName = askSkillNameFromPath(input.file_path || input.filePath || input.path, [askSkillsRoot(), SKILLS_ROOT])
  return skillName ? `ask-${skillName}` : ""
}

// Tell whether an Agent tool call dispatched the ask-worker, matching the bare or plugin-namespaced agent name.
function isWorkerAgentCall(payload) {
  const agentType = String(payload.tool_input?.subagent_type || "").trim().split(":").pop()
  return agentType === "ask-worker"
}

// Tell whether an agent result is an independent REVIEW or AUDIT report on a diff; BLOCKED and FAILED never count.
function reportsIndependentReview(payload) {
  // The worker executes work and must never clear the review gate, even if it prints a REVIEW marker by mistake.
  if (isWorkerAgentCall(payload)) return false
  const response = payload.tool_response ?? payload.tool_result
  // Read the agent's text parts directly so the diff identity is not polluted by JSON escaping.
  const text = Array.isArray(response?.content) ? response.content.map((part) => part?.text || "").join("\n") : response
  const evidence = parseWorkflowEvidence(text)
  // A report without a diff identity cannot be tied to the edited diff, so it never clears the gate.
  return Boolean(evidence?.diffIdentity) && ["PASS", "FINDINGS"].includes(evidence.status) && ["REVIEW", "AUDIT"].includes(evidence.phase)
}

// Mark the review gate satisfied for the current diff and allow the close hint to show again after the next edit.
function clearReviewGate(sessionId) {
  saveState(sessionId, { ...loadState(sessionId), needsCodeReview: false, reviewHintShown: false })
}

// Resolve the file an edit-style tool call wrote, across the input shapes of Edit, Write, MultiEdit, and NotebookEdit.
function readEditedPath(payload) {
  const input = payload.tool_input || {}
  const editedPath = input.file_path ?? input.notebook_path ?? input.path
  return typeof editedPath === "string" ? editedPath : ""
}

// Build the one-time nudge that sends the agent to the human-first writing skill after it writes a prose file.
// The routing hook only sees the user's prompt, so this is the only signal for prose the prompt did not name.
function buildProseNudge(payload, state) {
  if (state.textWritingHintShown) return ""
  const editedPath = readEditedPath(payload)
  if (!isProseFilePath(editedPath, payload.cwd)) return ""
  return `You edited ${path.basename(editedPath)}, which is human-facing text. ${skillReadAction(SKILL_TEXT_WRITING)} and apply its self-check (no habitual triples, varied sentence length, concrete detail) before you finish the prose.`
}

// Record that the writing skill is loaded so the prose nudge stays quiet for the rest of the session.
function markTextWritingLoaded(sessionId) {
  saveState(sessionId, { ...loadState(sessionId), textWritingHintShown: true })
}

// Remind a resumed session that summarized skill use is history, not loaded guidance.
function buildResumeContext() {
  return [
    "Resumed from a summary: skill instructions read earlier are no longer in context, and a summary's claims about skill use are historical.",
    `Before editing substantial work, re-check the request against the routing table, ${skillReadAction(SKILL_DEVELOP)} and any matching workflow skill again, then compare the plan and gate ledger with the repository state.`,
  ].join("\n")
}

// Record that a workflow skill was read, so the compaction ledger can say which ones were loaded this session.
function recordLoadedSkill(sessionId, skillId) {
  if (!skillId.startsWith("ask-")) return
  const state = loadState(sessionId)
  const loaded = Array.isArray(state.loadedSkills) ? state.loadedSkills : []
  if (!loaded.includes(skillId)) saveState(sessionId, { ...state, loadedSkills: [...loaded, skillId] })
}

// List the changed paths of the working tree (porcelain status), empty when git is unavailable.
function listDirtyFiles(cwd) {
  try {
    const result = spawnSync("git", ["status", "--porcelain"], { cwd, encoding: "utf8", timeout: 3000 })
    if (result.status !== 0) return []
    // Drop the two status columns and the separating space from each porcelain line.
    return result.stdout.split("\n").filter(Boolean).map((line) => line.slice(3))
  } catch {
    return []
  }
}

// List the most recently changed plan documents under plans/, newest first, as `path (status, done/total)` labels.
function listRecentPlans(cwd) {
  return listPlans(cwd)
    .slice(0, LEDGER_MAX_PLANS)
    // Label each plan with its status and progress so the ledger shows more than a path.
    .map((plan) => `${plan.path} (${plan.status}, ${plan.done}/${plan.total})`)
}

// Render one line per active plan so a fresh, resumed, or compacted session knows the plan exists; empty on any failure.
function buildActivePlanContext(cwd) {
  try {
    return listPlans(cwd)
      // Only plans marked active are announced.
      .filter((plan) => plan.status === "active")
      .map(activePlanLine).join("\n")
  } catch {
    return ""
  }
}

// Snapshot what compaction would otherwise flatten: the branch, the dirty tree, and the plan documents. Paths only, never contents.
function collectCompactLedger(payload) {
  const cwd = payload.cwd || process.cwd()
  const dirtyFiles = listDirtyFiles(cwd)
  return { trigger: payload.trigger || "", branch: currentGitBranch(cwd), dirtyTotal: dirtyFiles.length, dirtyFiles: dirtyFiles.slice(0, LEDGER_MAX_FILES), plans: listRecentPlans(cwd) }
}

// Render the ledger and workflow state as a short block the agent can trust over the summary when they differ.
function buildLedgerContext(state) {
  const ledger = state.compactLedger
  if (!ledger) return ""
  const workflow = state.workflow
  const loaded = Array.isArray(state.loadedSkills) ? state.loadedSkills : []
  const dirty = ledger.dirtyTotal > 0 ? `${ledger.dirtyTotal} changed (${ledger.dirtyFiles.join(", ")}${ledger.dirtyTotal > ledger.dirtyFiles.length ? ", ..." : ""})` : "clean"
  return [
    "Compaction ledger, recorded by Agent Skills Kit before the summary was written; where it differs from the summary, trust the ledger and verify against the repository:",
    workflow ? `- ${workflowLine(workflow)} Code review pending: ${state.needsCodeReview ? "yes" : "no"}.` : "",
    `- Skills read this session: ${loaded.length > 0 ? loaded.join(", ") : "none recorded"}.`,
    `- Branch: ${ledger.branch || "unknown"}. Working tree: ${dirty}.`,
    ledger.plans.length > 0 ? `- Plan files: ${ledger.plans.join(", ")}.` : "",
  ].filter(Boolean).join("\n")
}

// Name the sections of the compact template that a summary lacks; a heading counts in plain, bold, or markdown form.
function missingSummarySections(summary) {
  const text = String(summary || "")
  // Keep each template section whose heading does not start any line of the summary.
  return COMPACT_SECTIONS.filter((section) => !new RegExp(`^[\\s#*>\\d.)-]*${section}\\b`, "im").test(text))
}

// Look up the checked-out branch of the session's working directory; empty when git is unavailable or HEAD is detached.
function currentGitBranch(cwd) {
  try {
    const result = spawnSync("git", ["symbolic-ref", "--short", "HEAD"], { cwd: cwd || process.cwd(), encoding: "utf8", timeout: 3000 })
    return result.status === 0 ? result.stdout.trim() : ""
  } catch {
    return ""
  }
}

// Decide what Claude Code is told: an approvable verdict becomes a permission prompt, everything else a denial. Bypass
// mode never prompts as far as the docs say, so there an approvable verdict stays a denial instead of a silent pass.
function resolveHookDecision(verdict, permissionMode) {
  return verdict.decision === DECISION_ASK && permissionMode !== "bypassPermissions" ? DECISION_ASK : DECISION_DENY
}

// Build the PreToolUse output for a guard verdict. A denial goes to the agent, so it says the agent cannot run the
// command and must hand it to the user. An ask goes to the user's permission prompt, so it says what to confirm.
function buildGuardOutput(verdict, permissionMode) {
  const decision = resolveHookDecision(verdict, permissionMode)
  const reason = decision === DECISION_ASK
    ? `Agent Skills Kit git guard: ${verdict.reason}. Allow it only if you asked for this; if it is declined, the agent must tell you what it intended and let you run it.`
    : `Blocked by the Agent Skills Kit git guard: ${verdict.reason}. You do not have authority to run this. Tell the user what you intended and let them run it themselves.`
  return JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: decision, permissionDecisionReason: reason } })
}

// Guard destructive git commands before the Bash tool runs them: hard denials for the destructive ones, a permission prompt
// for a plain push to a protected branch. ASK_GIT_GUARD=off disables, =strict denies every push.
function guardBash(payload) {
  const mode = resolveGuardMode(process.env.ASK_GIT_GUARD)
  const command = payload.tool_input?.command
  if (mode === "off" || typeof command !== "string" || !command.trim()) return
  const currentBranch = needsCurrentBranch(command) ? currentGitBranch(payload.cwd) : ""
  const verdict = evaluateGitCommand(command, { mode, currentBranch })
  if (verdict) process.stdout.write(buildGuardOutput(verdict, payload.permission_mode))
}

// Handle one hook event and emit only the event-supported JSON shape.
async function main() {
  const event = process.argv[2]
  const payload = await readInput()
  const sessionId = readSessionId(payload)

  if (event === "guard-bash") {
    guardBash(payload)
    return
  }

  if (event === "post-edit") {
    // Arm the review gate first so a prose-classification problem can never leave an edit unreviewed.
    // Mechanical edits (docs, CHANGELOG, VERSION, tests) leave it as it was: they never earn a review round of their own.
    const previousState = loadState(sessionId)
    const state = { ...previousState, needsCodeReview: Boolean(previousState.needsCodeReview) || !isMechanicalEditPath(readEditedPath(payload), payload.cwd) }
    saveState(sessionId, state)
    const nudge = buildProseNudge(payload, state)
    if (!nudge) return
    saveState(sessionId, { ...state, textWritingHintShown: true })
    process.stdout.write(buildHookOutput("PostToolUse", nudge))
    return
  }

  if (event === "post-skill") {
    const loadedSkill = readLoadedSkill(payload)
    if (loadedSkill === `ask-${SKILL_CODE_REVIEW}`) clearReviewGate(sessionId)
    if (loadedSkill === `ask-${SKILL_TEXT_WRITING}`) markTextWritingLoaded(sessionId)
    recordLoadedSkill(sessionId, loadedSkill)
    return
  }

  // A REVIEW/AUDIT agent report already satisfies the gate for this diff; a later edit re-arms the reminder.
  if (event === "post-agent") {
    if (reportsIndependentReview(payload)) clearReviewGate(sessionId)
    return
  }

  if (event === "post-skill-read") {
    const loadedSkill = readLoadedSkillFile(payload)
    if (loadedSkill === `ask-${SKILL_CODE_REVIEW}`) clearReviewGate(sessionId)
    if (loadedSkill === `ask-${SKILL_TEXT_WRITING}`) markTextWritingLoaded(sessionId)
    recordLoadedSkill(sessionId, loadedSkill)
    return
  }

  if (event === "session-start") {
    pruneStates()
    const state = loadState(sessionId)
    const compacted = payload.source === "compact"
    // The ledger describes one compaction only, so it is injected here and then dropped from the state.
    const ledgerContext = compacted ? buildLedgerContext(state) : ""
    // Compaction drops earlier hook context, so the risk line and the prose nudge must be shown again.
    if (compacted) saveState(sessionId, { ...state, announcedRisk: undefined, textWritingHintShown: undefined, compactLedger: undefined })
    const resumed = compacted || payload.source === "resume"
    const activePlans = buildActivePlanContext(payload.cwd || process.cwd())
    // The plan lines also reach the user as a systemMessage, so the status shows without running /status.
    process.stdout.write(buildHookOutput("SessionStart", [buildSessionContext(), resumed ? buildResumeContext() : "", ledgerContext, activePlans].filter(Boolean).join("\n"), activePlans))
    return
  }

  // Snapshot the state compaction would flatten, for SessionStart(compact) to hand back after the summary exists.
  if (event === "pre-compact") {
    saveState(sessionId, { ...loadState(sessionId), compactLedger: collectCompactLedger(payload) })
    return
  }

  // Claude Code discards PostCompact output except stderr, so a thin summary is reported there (exit 2) and nowhere else.
  if (event === "post-compact") {
    const missing = missingSummarySections(payload.compact_summary)
    if (missing.length === 0) return
    process.stderr.write(`Agent Skills Kit: the compaction summary has no ${missing.join(", ")} section. The ledger and the repository stay the source of truth after compaction.\n`)
    process.exitCode = 2
    return
  }

  if (event === "subagent-start") {
    process.stdout.write(buildHookOutput("SubagentStart", routingContextLines().join("\n")))
    return
  }

  const skills = await loadSkills([SKILLS_ROOT])

  if (event === "prompt") {
    const result = buildPromptHint(readPrompt(payload), skills, loadState(sessionId))
    saveState(sessionId, result.state)
    if (result.text) process.stdout.write(buildHookOutput("UserPromptSubmit", result.text))
  }
}

// Never let a hook failure break the agent session.
main().catch((error) => {
  console.error(`agent-skills-kit hook ignored an unexpected error: ${error.message}`)
  process.exitCode = 0
})
