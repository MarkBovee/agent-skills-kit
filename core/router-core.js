const fs = require("node:fs/promises")
const fsSync = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const DEFAULT_MAX_HINTS = 4
const DEFAULT_MAX_LISTED_SKILLS = 8
const INTERACTION_GUARD_THRESHOLD = 5
const MAX_SESSION_CACHE = 100
const CODE_EDIT_TOOL_IDS = new Set(["edit", "write", "patch", "apply_patch"])

const SKILL_DEVELOP = "develop"
const SKILL_INTAKE = "intake"
const SKILL_CODE_REVIEW = "code-review"
const SKILL_VERIFICATION = "verification"
const SKILL_DEBUGGING = "debugging"
const SKILL_IMPROVE = "improve"
const SKILL_DESIGN = "design"
const SKILL_DESIGN_REVIEW = "design-review"
const SKILL_SESSION_REVIEW = "session-review"
const SKILL_AGENT_WORKFLOWS = "agent-workflows"
const SKILL_WRITE_SKILL = "write-skill"
const SKILL_TEXT_WRITING = "text-writing"
const SKILL_DOCUMENTATION = "documentation"
const SKILL_RESEARCH = "research"
const SKILL_DEEP_RESEARCH = "deep-research"
const SKILL_OBSERVABILITY = "observability"
const SKILL_PIXEL_ART = "pixel-art"
const SKILL_GH_INBOX = "gh-inbox"
const SKILL_SUMMARY = "summary"
const SKILL_HANDOFF = "handoff"
const REVIEW_COMPLETION_MARKER = "ASK_REVIEW_COMPLETE"

const ASK_SKILL_NAMES = new Set([
  SKILL_AGENT_WORKFLOWS, SKILL_CODE_REVIEW, SKILL_DEBUGGING, SKILL_DEEP_RESEARCH,
  SKILL_DESIGN, SKILL_DESIGN_REVIEW, SKILL_DEVELOP, SKILL_GH_INBOX, SKILL_IMPROVE,
  SKILL_INTAKE, SKILL_OBSERVABILITY, SKILL_PIXEL_ART, SKILL_RESEARCH, SKILL_SESSION_REVIEW,
  SKILL_SUMMARY, SKILL_HANDOFF, SKILL_TEXT_WRITING, SKILL_DOCUMENTATION, SKILL_VERIFICATION, SKILL_WRITE_SKILL,
])
const VALID_EXECUTION_TIERS = new Set(["light", "standard", "deep"])
const VALID_DELEGATION_MODES = new Set(["auto", "prefer-subagent", "owner-only"])
const WORKFLOW_PHASES = ["INTAKE", "RESEARCH", "PLAN", "PLAN_CHECK", "EXECUTE", "VALIDATE", "REVIEW", "ITERATE", "AUDIT", "RELEASE_GATE", "DONE", "BLOCKED"]
const WORKFLOW_RISK_LEVELS = new Set(["small", "normal", "significant", "release-sensitive"])
const RELEASE_RISK_PHRASES = ["release candidate", "production readiness", "ready to ship", "ready to merge", "release-sensitive"]
const SIGNIFICANT_RISK_PHRASES = [
  "architecture", "architectural", "migration", "ownership", "routing change", "multi-module",
  "backwards compatibility", "cross-cutting", "significant refactor", "security",
  "authentication", "authorization", "credential", "password", "token", "secret handling",
  "access control", "permission check", "sql injection", "injection", "xss", "cross-site scripting",
  "csrf", "race condition", "buffer overflow", "side-channel", "privilege escalation",
  "encryption", "cryptography", "privacy", "sensitive data", "data leak", "data exfiltration",
  "data loss", "data corruption", "input validation", "path traversal", "remote code execution",
  "bypass", "vulnerability", "exploit", "auth", "oauth", "ssl", "tls", "crypto",
  "login", "session management", "api key", "api secret", "schema change", "database schema",
  "db column removal", "ssrf", "rce", "idor", "xxe",
]
const SMALL_RISK_PHRASES = [
  "typo", "documentation-only", "docs only", "rename variable", "version bump", "changelog tweak",
  "small local fix", "small local bug fix", "small bug fix", "small fix", "quick fix", "tiny fix", "small change",
  "small adjustment", "minor adjustment",
]
const LARGE_BRIEF_PHRASES = [
  "large multi-issue brief", "multiple issues", "all issues", "maximum compatibility",
  "end-to-end implementation", "merge and release", "release-sensitive brief",
]
const DEEP_RESEARCH_PHRASES = [
  "deep research", "exhaustive research", "comprehensive investigation",
  "complex technical investigation", "complex research", "contested research",
  "high-stakes research", "high stakes research", "complex contested high-stakes question",
  "complex compatibility question", "complex compatibility issue", "complex question", "multiple sources",
  "multi-source research", "multi source research", "conflicting evidence",
  "full compatibility investigation", "compare competing implementations",
  "compare local and upstream implementations", "investigate protocol behavior",
  "protocol behavior exhaustively",
  "investigate historical changes", "determine protocol behaviour",
  "research everything relevant", "investigate open issues", "open issues comprehensively", "compare against upstream",
]
const EXPLICIT_DEEP_RESEARCH_PHRASES = [
  "deep research", "exhaustive research", "comprehensive investigation",
  "complex technical investigation", "complex research", "contested research",
  "high-stakes research", "high stakes research", "research everything relevant",
  "open issues comprehensively", "multi-source research", "multi source research", "multiple sources", "complex question",
  "conflicting evidence",
]
const COMPARATIVE_DEEP_RESEARCH_PHRASES = DEEP_RESEARCH_PHRASES.filter(
  // Execute this callback within the surrounding workflow.
  (phrase) => !EXPLICIT_DEEP_RESEARCH_PHRASES.includes(phrase),
)
const RESEARCH_PHRASES = [
  "research this", "research question", "find evidence", "compare sources",
  "investigate current state", "look into this technology", "research documentation",
]

const PIXEL_ART_PHRASES = [
  "pixel art", "pixelart", "pixel-art", "pixel sprite", "draw a sprite",
  "make a sprite", "create a sprite", "sprite sheet", "spritesheet", "tileset",
  "8-bit art", "16-bit art", "8-bit style", "16-bit style",
  "isometric pixel art", "2.5d pixel art", "volumetric pixel art",
  "pixel art cutaway", "isometric pixel art scene", "2.5d pixel",
  "volumetric pixel", "draw isometric", "isometric building",
  "cutaway scene", "draw cutaway", "architectural cutaway",
  "draw a 2.5d", "volumetric workshop",
]

const OBSERVABILITY_PHRASES = [
  "observability", "instrumentation", "add logging", "structured logging",
  "log levels", "add metrics", "adding metrics", "metrics dashboard", "set up metrics",
  "set up tracing", "distributed tracing", "opentelemetry",
  "set up alerting", "alerting on", "alert rule", "runbook",
  "telemetry setup", "app telemetry", "monitor this feature",
  "production visibility", "how do we observe", "what is working in production",
  "monitoring alerts", "instrument this",
]

const CODE_WORK_TOOL_IDS = new Set(["edit", "write", "apply_patch"])
const RECENT_TOOL_MAX = 20

const IMPROVE_PHRASES = [
  "improve", "audit", "tech debt", "tech debt audit", "audit codebase",
  "improve codebase", "direction", "audit and plan", "refactor this",
  "refactoren", "code cleanup", "opschonen", "simplify this code",
  "vereenvoudigen", "remove over-engineering", "deduplicate logic",
  "restructure this code", "reduce complexity", "untangle this",
  "clean architecture mess", "clean up", "debt", "code smell",
]

// Signal phrases per skill. Case-insensitive match. Order = cascade priority.
const BUG_PHRASES = [
  "bug", "failing test", "broken build", "debug", "debuggen", "error",
  "start debugging", "start investigating", "fout opsporen", "crash",
  "stack trace", "race condition", "memory leak", "not working",
  "doesn't work", "broke", "regression",
  "slow startup", "timeout", "hanging", "hangt", "crash loop", "malfunction",
  "returns the wrong", "wrong result", "wrong output", "find the cause", "find the root cause",
  "started failing", "unexpected behavior",
]
// Bug phrases that also appear in routine inbox, triage, and release prompts without describing a failure.
const WEAK_BUG_PHRASES = new Set(["bug", "debug", "debuggen", "error", "regression", "timeout", "broke"])
// Administrative contexts where a weak bug phrase is usually a topic, not a symptom.
const ADMIN_CONTEXT_PHRASES = [
  "gh inbox", "github inbox", "triage", "version bump", "release prep", "prepare a release", "cut a release",
  "retrospective",
]
const DESIGN_PHRASES = [
  "design a ui", "redesign this page", "improve ux", "polish the frontend",
  "landing page design", "dashboard design", "mobile app ui", "design system",
  "ui review", "redesign the frontend", "improve this page", "ux",
  "user interface", "frontend design", "visual design", "css polish",
]
const SESSION_REVIEW_PHRASES = [
  "retrospective", "retro", "reflect on session", "how did i use skills",
  "file an issue", "create issue", "github issue",
  "file issue", "gh issue create", "open issue", "create ticket",
]
const AGENT_PHRASES = [
  "multi-agent", "parallel work", "agent coordination", "task handoff",
  "subagent delegation", "parallelize",
]
const WRITE_SKILL_PHRASES = [
  "create skill", "revise skill", "skill design", "trigger-focused",
  "write skills", "improve skills", "skill improvement", "skill gap",
  "workflow improvement", "routing gap", "missing guardrail",
  "prompt pack improvement", "reusable improvement", "agent missed",
  "auto improvement", "new skill", "write a skill", "author skill",
]
// Checked before REVIEW_PHRASES: "review this design" must not fall through to code review.
const DESIGN_REVIEW_PHRASES = [
  "review this design", "check for ai slop", "ai slop", "does this look ai-generated",
  "look ai-generated", "looks ai-generated", "design review", "audit the design",
  "does this look premium",
]
const REVIEW_PHRASES = [
  "review", "nakijken", "diff", "pull request", "code review",
  "fresh eyes", "start reviewing", "review deze wijziging",
  "after code changes", "after coding", "before claiming done",
  "code reviewen", "check de wijziging", "review changes",
  "second look", "bekijk de diff", "controleer de code",
  "code check", "diff review", "PR review",
]
const COMPLETION_PHRASES = [
  "done", "finished", "ready", "handoff", "hand off", "wrap up",
  "claim success", "klaar", "gereed", "afronden", "afgerond",
  "task complete", "finishing work", "workspace done", "inleveren",
  "all done", "good to go",
  "verify", "verifiëren", "prove", "controleren of het werkt",
  "bewijzen dat het werkt",
  "test de fix", "check of het werkt", "validate", "valideren",
  "cleanup", "clean up",
]

// Signal phrases for human-first writing. Chosen to avoid colliding with
// develop triggers (write/rewrite) and write-skill phrases (create skill).
const TEXT_WRITING_PHRASES = [
  "anti-slop", "make this sound human", "sound human", "not read like ai",
  "read like ai", "not ai", "write a tweet", "draft email", "draft an email",
  "write an email", "cover letter", "linkedin post", "blog post", "newsletter",
  "copywriting", "schrijf als mens", "niet ai", "menselijk laten klinken",
  "text-writing", "text writing",
  "schrijf de tekst", "schrijf de teksten", "herschrijf de tekst", "teksten herschrijven",
]
// Match project-wide documentation migrations without hijacking ordinary docs edits.
const DOCUMENTATION_ACTION_PHRASES = [
  "consolidate repository documentation",
  "reorganize repository documentation", "reorganize the documentation",
  "documentatie herstructureren", "documentatie migreren", "herorden de documentatie",
]
const DOCUMENTATION_PHRASES = ["documentation migration", ...DOCUMENTATION_ACTION_PHRASES]
// First path segment under the project root (or under a dot-directory like .github) that holds agent guidance, generated output, or local planning.
const NON_PROSE_ROOT_DIRECTORIES = new Set(["skills", "rules", "commands", "prompts", "agents", "plans"])
// Host and tool directories that never hold project prose, wherever they sit: this also keeps the agent's own notes
// (plan files, auto-memory) under the user's home from spending the one-time prose nudge.
const NON_PROSE_ANYWHERE_DIRECTORIES = new Set([".claude", ".agents", ".codex", ".copilot", ".opencode", ".dsh", "node_modules", ".git"])
// Exported copies, agent memory, and mechanical release logs (cost-aware routing hands changelog edits to a cheap subagent).
const NON_PROSE_FILE_NAMES = new Set(["skill.md", "copilot-instructions.md", "changelog.md", "memory.md"])
// Agent instruction files: AGENTS.md, CLAUDE.md, GEMINI.md and their local variants (CLAUDE.local.md), plus *.instructions.md,
// *.prompt.md, and *.agent.md.
const AGENT_INSTRUCTION_FILE_PATTERN = /^(?:agents|claude|gemini)(?:\.(?:local|override|user|private))?\.md$|\.(?:instructions|prompt|agent)\.md$/
const PROSE_FILE_EXTENSIONS = /\.(?:md|mdx|markdown|rst|adoc)$/i

// Tell whether a written file is human-facing prose (README, docs page, security policy) rather than code, agent instructions, or a release log.
// Layout rules (skills/, rules/, ...) only apply below `cwd`, so a project that lives under a folder named "agents" still counts.
function isProseFilePath(filePath, cwd) {
  if (typeof filePath !== "string" || !filePath.trim()) return false
  const fileName = path.basename(filePath).toLowerCase()
  const hasProseName = fileName === "readme" || PROSE_FILE_EXTENSIONS.test(fileName)
  if (!hasProseName || NON_PROSE_FILE_NAMES.has(fileName) || AGENT_INSTRUCTION_FILE_PATTERN.test(fileName)) return false
  const projectRelative = typeof cwd === "string" && cwd && path.isAbsolute(filePath) ? path.relative(cwd, filePath) : filePath
  // Drop empty and "." segments so a file at the project root has no directories.
  const directories = path.dirname(projectRelative).split(/[\\/]/).filter((segment) => segment && segment !== ".")
  // Host tool directories never hold project prose, inside the project or in the user's home.
  if (directories.some((directory) => NON_PROSE_ANYWHERE_DIRECTORIES.has(directory.toLowerCase()))) return false
  const outsideProject = path.isAbsolute(projectRelative) || directories[0] === ".."
  // The project layout only judges files below the working directory; elsewhere the name and tool directories decide.
  // A dot-directory such as .github or .cursor hides its layout one level down (.github/prompts, .cursor/rules).
  const layoutRoot = (directories[0] || "").startsWith(".") ? directories[1] : directories[0]
  return outsideProject || !NON_PROSE_ROOT_DIRECTORIES.has((layoutRoot || "").toLowerCase())
}

const TEST_DIRECTORY_PATTERN = /(?:^|[\\/])(?:tests?|__tests__)[\\/]/i
const TEST_FILE_NAME_PATTERN = /\.(?:test|spec)\.[a-z]+$/i

// Reduce an edited path to its project-relative form; "" when it sits outside the project or cannot be resolved.
// Directory names above the project (a checkout under ~/tests) must never influence the mechanical-edit decision.
function projectRelativeEditPath(filePath, cwd) {
  const normalized = path.normalize(filePath)
  const relative = path.isAbsolute(normalized) ? (typeof cwd === "string" && cwd && path.isAbsolute(cwd) ? path.relative(cwd, normalized) : "") : normalized
  return relative.split(/[\\/]/).includes("..") ? "" : relative
}

// Tell whether an edit is mechanical (docs, release log, root VERSION file, tests) and so never needs its own review round.
// An unknown, outside-project, or ambiguous path is never mechanical, so it still arms the review reminder.
function isMechanicalEditPath(filePath, cwd) {
  if (typeof filePath !== "string" || !filePath.trim()) return false
  const relative = projectRelativeEditPath(filePath, cwd)
  if (!relative) return false
  if (relative === "VERSION" || path.basename(relative).toLowerCase() === "changelog.md") return true
  return TEST_DIRECTORY_PATTERN.test(relative) || TEST_FILE_NAME_PATTERN.test(relative) || isProseFilePath(filePath, cwd)
}

const AMBIGUITY_PHRASES = [
  "specify requirements", "requirements spec", "requirements specification", "design brief",
  "requirements capture", "requirements engineering", "decision register", "requirements traceability",
  "traceable requirements", "validation gate", "readiness gate", "handover package", "spec before build",
  "truth spine", "requirements-driven", "formalize requirements",
  "brainstorm", "brainstormen", "fuzzy idea", "design tradeoff",
  "unsure what to build", "product direction", "idee uitwerken",
  "ambiguous", "unclear scope", "behavior-changing work",
  "fuzzy requirements", "what should we build", "wat moeten we bouwen",
  "wat moeten we maken", "best approach", "how should we approach",
  "not sure where to start", "start by clarifying", "start with questions",
  "ik weet niet waar te beginnen", "hoe pakken we dit aan",
  "plan", "plannen", "multi-file work", "multi-phase work", "migration",
  "sequencing risk",
  "staged refactor", "stages", "service by service",
  "dependency chain", "sequential steps",
  "per service", "per laag", "stap voor stap",
  "start planning", "start with a plan",
  "werk voorplannen", "uncertain", "unsure", "which approach",
  "cross-cutting", "cross cutting", "scope is unclear",
  "requirements are unclear", "what should we do next", "what next",
  "grill me", "grill this plan", "stress-test this plan", "challenge my plan", "scherp mijn plan",
]
// Checked before REVIEW_PHRASES and COMPLETION_PHRASES: asking for a handoff brief is not a claim that work is ready.
const HANDOFF_PHRASES = [
  "write a handoff", "handoff document", "handoff brief", "hand over to a fresh agent",
  "overdracht schrijven", "continue in a new session", "fresh agent", "context is full", "pick this up later",
]
// Checked before REVIEW_PHRASES so "what changed in the diff" explains the change instead of reviewing it.
const SUMMARY_PHRASES = [
  "summarize the changes", "summarise the changes", "summarize what you", "recap the changes",
  "what did you change", "what changed", "what did you build", "explain what you built",
  "walk me through", "explain this so i can own it", "wait what", "wait, what",
  "i don't understand", "explain that simpler", "re-pitch", "repitch",
  "leg uit wat je gedaan hebt", "vat samen wat je", "wat is er veranderd",
]

// A brand-new session has no route yet: the workflow stays null until a real
// routing decision (an actual prompt or comparable input) establishes one, so
// no surface can render a predicted default workflow before ASK decides.
function createEmptySessionState() {
  return {
    matchedSkills: [], needsCodeReview: false, shouldCaptureImprovement: false,
    needsDesignReview: false,
    reviewGeneration: 0, reviewReference: "", reviewEvidence: null, reviewFollowUp: null,
    executionProfile: null,
    toolCallCount: 0, interactionCountSinceSkillLoad: 0,
    recentToolIds: [], recentEditedPaths: [],
    hasDoneSessionAudit: false, skillsLoadedCount: 0,
    workflow: null,
  }
}

// Execute the unique helper.
function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

// Detect the explicit handoff marker emitted when a delegated code review is complete.
function hasReviewCompletionSignal(value) {
  if (typeof value === "string") return value.includes(REVIEW_COMPLETION_MARKER)
  try {
    return JSON.stringify(value)?.includes(REVIEW_COMPLETION_MARKER) === true
  } catch {
    return false
  }
}

// Accept only a terminal delegated-review marker, not incidental documentation text.
function hasTerminalReviewCompletion(value) {
  const text = typeof value === "string" ? value : value?.output
  return typeof text === "string" && /(?:^|\n)ASK_REVIEW_COMPLETE\s*$/.test(text.trim())
}

// Parse structured metadata from a delegated review handoff.
function parseReviewCompletion(value) {
  const text = typeof value === "string" ? value : value?.output
  if (typeof text !== "string" || !hasTerminalReviewCompletion(text)) return null
  // Map each item through the local transformation.
  const metadata = Object.fromEntries([...text.matchAll(/^review-(generation|scope|reference|result|completed-at):\s*(.+)$/gm)].map((match) => [match[1], match[2].trim()]))
  const generation = Number.parseInt(metadata.generation, 10)
  if (!Number.isInteger(generation) || !metadata.scope || !metadata.reference || !metadata.result || !metadata["completed-at"]) return null
  return { generation, scope: metadata.scope, reference: metadata.reference, result: metadata.result, completedAt: metadata["completed-at"] }
}

// Accept review evidence only when it covers current edit generation.
function reviewCompletionMatches(value, generation, phase = "REVIEW", currentReference = "") {
  const evidence = parseReviewCompletion(value)
  return evidence !== null && evidence.generation === generation && evidence.result === "PASS"
    && Boolean(currentReference) && evidence.reference === currentReference
    && (phase === "REVIEW" ? evidence.scope === "REVIEW" : phase === "AUDIT" && evidence.scope === "final-diff")
}

// Confirm that accepted workflow evidence completed the current review or audit gate.
function reviewEvidenceAccepted(workflow, evidence) {
  if (!evidence || evidence.status !== "PASS") return false
  if (!["REVIEW", "AUDIT"].includes(evidence.phase)) return false
  if (!workflow) return false
  return workflow.diffIdentity === evidence.diffIdentity
    && workflow.completedGates?.includes(evidence.phase)
    && (workflow.unresolvedFindings || []).length === 0
}

// Block release-sensitive work when the host cannot identify the exact edited diff.
function blockWorkflowForMissingDiffIdentity(workflow) {
  if (!workflow) return workflow
  return {
    ...workflow,
    phase: "BLOCKED",
    completedGates: [],
    unresolvedFindings: [],
    diffIdentity: "",
    releaseStatus: workflow.risk === "release-sensitive" ? "BLOCKED" : workflow.releaseStatus,
  }
}

// Execute the has phrase signal helper.
function hasPhraseSignal(query, phrases) {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return false
  // Test whether any item satisfies the local predicate.
  return phrases.some((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    try {
      return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(normalized)
    } catch {
      return normalized.includes(phrase)
    }
  })
}

// Tell whether a prompt describes a failure: a strong bug phrase always counts, a weak one only outside administrative work.
function describesFailure(query) {
  const hits = matchingPhrases(query, BUG_PHRASES)
  if (hits.length === 0) return false
  // Any phrase outside the weak set is a failure symptom by itself.
  if (hits.some((phrase) => !WEAK_BUG_PHRASES.has(phrase))) return true
  return !hasPhraseSignal(query, ADMIN_CONTEXT_PHRASES)
}

// Count distinct phrase signals for one route so the cascade can tell whether a
// skill's triggers actually fired without changing priority-based selection.
function matchingPhrases(query, phrases) {
  const normalized = String(query || "").trim().toLowerCase()
  if (!normalized) return []
  // Keep items that satisfy the local predicate.
  return phrases.filter((phrase) => hasPhraseSignal(normalized, [phrase]))
}

// Execute the strip quotes helper.
function stripQuotes(value) {
  return value.replace(/^['"]|['"]$/g, "").trim()
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match) return {}
  const result = {}
  let currentListKey = null
  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    const listItem = line.match(/^[-*]\s+(.*)$/)
    if (currentListKey && listItem) {
      if (!Array.isArray(result[currentListKey])) result[currentListKey] = []
      result[currentListKey].push(stripQuotes(listItem[1]))
      continue
    }
    const keyValue = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (!keyValue) continue
    const [, key, rawValue] = keyValue
    if (!rawValue) { currentListKey = key; result[key] = []; continue }
    currentListKey = null
    result[key] = stripQuotes(rawValue)
  }
  return result
}

function stripFrontmatter(content) {
  return content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "")
}

function toSingleLine(text, maxLength = 120) {
  const singleLine = text.replace(/\s+/g, " ").trim()
  if (singleLine.length <= maxLength) return singleLine
  return `${singleLine.slice(0, maxLength - 3).trim()}...`
}

function normalizeStringList(value) {
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter(Boolean)
  if (typeof value === "string") return [value.trim()].filter(Boolean)
  return []
}

function parseBooleanField(value) {
  if (value === true || value === false) return value
  if (typeof value !== "string") return false
  return value.trim().toLowerCase() === "true"
}

function parseExecutionTier(value, fallback = "standard") {
  if (typeof value !== "string") return fallback
  const normalized = value.trim().toLowerCase()
  return VALID_EXECUTION_TIERS.has(normalized) ? normalized : fallback
}

function parseDelegationMode(value, fallback = "auto") {
  if (typeof value !== "string") return fallback
  const normalized = value.trim().toLowerCase()
  return VALID_DELEGATION_MODES.has(normalized) ? normalized : fallback
}

// Classify prompt risk so workflow gates scale with impact instead of applying
// the release process to every small edit.
function classifyWorkflowRisk(query) {
  const normalized = String(query || "").trim().toLowerCase()
  if (!normalized) return "normal"
  if (hasPhraseSignal(normalized, RELEASE_RISK_PHRASES)) return "release-sensitive"
  if (hasPhraseSignal(normalized, LARGE_BRIEF_PHRASES)) return "significant"
  if (hasPhraseSignal(normalized, DEEP_RESEARCH_PHRASES)) return "significant"
  if (hasPhraseSignal(normalized, SIGNIFICANT_RISK_PHRASES)) return "significant"
  if (hasPhraseSignal(normalized, SMALL_RISK_PHRASES)) return "small"
  return "normal"
}

// Treat only an explicit lifecycle-risk signal as a new route selection. Plain
// follow-up prompts retain the current task's risk and accumulated evidence.
function hasWorkflowRiskSignal(query) {
  const normalized = String(query || "").trim().toLowerCase()
  return hasPhraseSignal(normalized, [...RELEASE_RISK_PHRASES, ...LARGE_BRIEF_PHRASES, ...DEEP_RESEARCH_PHRASES, ...SIGNIFICANT_RISK_PHRASES, ...SMALL_RISK_PHRASES])
}

// Rank risk levels so a follow-up cannot silently weaken an active release flow.
function workflowRiskRank(risk) {
  return ["small", "normal", "significant", "release-sensitive"].indexOf(risk)
}

// Skip standalone review for explicitly small work and combine review for normal work.
function reviewModeForRisk(risk) {
  if (risk === "small") return "none"
  return risk === "normal" ? "combined" : "separate"
}

// Select lifecycle gates for a risk level; small work stops after validation.
function requiredWorkflowPhases(risk) {
  switch (risk) {
    case "small": return ["EXECUTE", "VALIDATE"]
    case "significant": return ["INTAKE", "PLAN", "PLAN_CHECK", "EXECUTE", "VALIDATE", "REVIEW", "AUDIT"]
    case "release-sensitive": return ["INTAKE", "PLAN", "PLAN_CHECK", "EXECUTE", "VALIDATE", "REVIEW", "AUDIT", "RELEASE_GATE"]
    default: return ["PLAN", "EXECUTE", "VALIDATE", "REVIEW"]
  }
}

// Require review when the workflow is unknown or explicitly includes the gate.
function workflowRequiresReview(workflow) {
  return !Array.isArray(workflow?.requiredPhases) || workflow.requiredPhases.includes("REVIEW")
}

// Build observable lifecycle state for router surfaces and subagent handoffs.
// Returns null when no routing decision exists yet: an empty input with no
// prior decision must stay neutral rather than adopt a generic default route.
function buildWorkflowState(query, previous = null) {
  const normalizedQuery = String(query || "").trim()
  const storedWorkflow = previous?.workflow || null
  // A workflow persisted by an older release may name a retired risk: drop it. A known risk with a retired phase keeps the risk
  // (so a release-sensitive flow is never weakened) and restarts at its first gate.
  const previousWorkflow = storedWorkflow && WORKFLOW_RISK_LEVELS.has(storedWorkflow.risk) ? storedWorkflow : null
  if (!normalizedQuery && !previousWorkflow) return null
  const classifiedRisk = classifyWorkflowRisk(normalizedQuery)
  const risk = previousWorkflow?.risk && (!hasWorkflowRiskSignal(normalizedQuery)
    || workflowRiskRank(classifiedRisk) < workflowRiskRank(previousWorkflow.risk))
    ? previousWorkflow.risk
    : classifiedRisk
  const startsNewReleaseTask = classifiedRisk === "release-sensitive" && hasWorkflowRiskSignal(normalizedQuery)
  const sameRisk = previousWorkflow?.risk === risk && !startsNewReleaseTask
  const requiredPhases = requiredWorkflowPhases(risk)
  return {
    risk,
    reviewMode: reviewModeForRisk(risk),
    phase: sameRisk && WORKFLOW_PHASES.includes(previousWorkflow.phase) ? previousWorkflow.phase : requiredPhases[0],
    requiredPhases,
    completedGates: sameRisk && Array.isArray(previousWorkflow.completedGates) ? previousWorkflow.completedGates : [],
    subagents: sameRisk && Array.isArray(previousWorkflow.subagents) ? previousWorkflow.subagents : [],
    unresolvedFindings: sameRisk && Array.isArray(previousWorkflow.unresolvedFindings) ? previousWorkflow.unresolvedFindings : [],
    diffIdentity: sameRisk ? (previousWorkflow.diffIdentity || "") : "",
    releaseStatus: sameRisk && previousWorkflow.releaseStatus
      ? previousWorkflow.releaseStatus
      : (risk === "release-sensitive" ? "PENDING" : "NOT_REQUIRED"),
  }
}

// Invalidate workflow evidence when a new code diff can no longer be covered by
// the completed gates or release decision from the previous diff.
function invalidateWorkflowForDiff(workflow, diffIdentity) {
  if (!workflow || !diffIdentity || workflow.diffIdentity === diffIdentity) return workflow
  return {
    ...workflow,
    phase: workflow.requiredPhases?.[0] || workflow.phase,
    completedGates: [],
    subagents: [],
    unresolvedFindings: [],
    diffIdentity,
    releaseStatus: workflow.risk === "release-sensitive" ? "PENDING" : "NOT_REQUIRED",
  }
}

// Short test-budget statement per workflow risk, mirrored from the verification skill.
const TEST_POLICY = {
  "small": "no new tests unless existing ones cannot prove the change",
  "normal": "new behavior at the public boundary; one regression test per bug only when cheap",
  "significant": "as normal plus one test per P0/P1 finding",
  "release-sensitive": "full proof set",
}

// Render concise lifecycle status for prompt and panel surfaces.
function workflowHintLines(workflow) {
  if (!workflow) return []
  const completed = new Set(workflow.completedGates || [])
  const gates = (workflow.requiredPhases || []).map((phase) => `${completed.has(phase) ? "PASS" : "TODO"}:${phase}`)
  const findings = (workflow.unresolvedFindings || []).length
  return [
    `Workflow: ${workflow.phase} | risk=${workflow.risk} | review=${workflow.reviewMode || "separate"} | diff=${workflow.diffIdentity || "UNSET"} | ${gates.join(" ")}`,
    `Evidence: subagents=${(workflow.subagents || []).length} | unresolved-findings=${findings} | release=${workflow.releaseStatus}`,
    `Tests: ${TEST_POLICY[workflow.risk] || TEST_POLICY.normal}`,
  ]
}

// Format the canonical skill identity for compact human-facing status surfaces.
function skillDisplayName(skillName) {
  if (typeof skillName !== "string" || !skillName.trim()) return null
  return skillName.trim().split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ")
}

// Describe the router's outstanding review obligations so a panel can show
// what ASK still needs and hide each item once its skill file is read. The
// action names the exact shared file; improvement capture stays prompt-only.
function pendingReviewRequirements(sessionState) {
  const pending = []
  if (sessionState?.needsCodeReview) pending.push({ flag: "needsCodeReview", skill: SKILL_CODE_REVIEW, label: "Code review needed", action: skillReadAction(SKILL_CODE_REVIEW) })
  if (sessionState?.needsDesignReview) pending.push({ flag: "needsDesignReview", skill: SKILL_DESIGN_REVIEW, label: "Design review needed", action: skillReadAction(SKILL_DESIGN_REVIEW) })
  return pending
}

// Build ordered active-skill facts for compact panels from actual skill loads.
// Route matches remain prompt-only guidance and never leak into the sidebar.
function activeSkillEntries(sessionState, activeSkill) {
  // Most recently loaded skills are closest context, so show them first after
  // the current skill instead of burying the immediately previous workflow.
  const loaded = [...(sessionState?.loadedSkills || [])].reverse().filter((skill) => typeof skill === "string" && skill.length > 0)
  const names = unique([activeSkill, ...loaded])
  return names.map((skill) => ({ skill, label: skillDisplayName(skill), current: skill === activeSkill }))
}

// Build the canonical status snapshot shared by prompt, event, and panel
// surfaces. Only a skill the agent actually loaded (or an explicit caller
// hand-off) appears here; route matches stay out of the sidebar entirely.
function buildRoutingStatus(route, sessionState, explicitSkill = "") {
  const activeSkill = explicitSkill
    || sessionState?.currentSkill
    || null
  return {
    activeSkills: activeSkillEntries(sessionState, activeSkill),
    pending: pendingReviewRequirements(sessionState),
  }
}

// Parse explicit subagent evidence without treating missing or malformed output
// as success; callers must handle BLOCKED and FAILED as non-passing results.
function parseWorkflowEvidence(value) {
  let text = typeof value === "string" ? value : (typeof value?.output === "string" ? value.output : "")
  if (!text) {
    try { text = JSON.stringify(value) || "" } catch { return null }
  }
  const match = text.match(/ASK_WORKFLOW_(PASS|FINDINGS|BLOCKED|FAILED)\b[^\n]*?\bphase=([A-Z_]+)/)
  if (!match) return null
  const knownPhase = WORKFLOW_PHASES.includes(match[2])
  // A PASS for a phase this release does not know (for example the retired SPEC) never completes the current gate. A failure,
  // finding, or block with an unknown phase still lands on the current gate so it can only slow a flow down.
  if (!knownPhase && match[1] === "PASS") return null
  const phase = knownPhase ? match[2] : null
  const diffIdentity = text.match(/\bdiff=([^\s]+)/)?.[1] || ""
  return { status: match[1], phase, diffIdentity }
}

// Move lifecycle status to a skill-owned phase while preserving collected
// evidence and making unresolved findings explicit. A session with no route
// yet stays null rather than fabricating a partial workflow object.
function workflowForSkill(workflow, skillName) {
  if (!workflow) return workflow
  const phaseBySkill = {
    [SKILL_RESEARCH]: "RESEARCH",
    [SKILL_DEEP_RESEARCH]: "RESEARCH",
    [SKILL_INTAKE]: "INTAKE",
    [SKILL_DEVELOP]: "EXECUTE",
    [SKILL_VERIFICATION]: "VALIDATE",
    [SKILL_CODE_REVIEW]: "REVIEW",
    [SKILL_IMPROVE]: "AUDIT",
  }
  const phase = phaseBySkill[skillName]
  return phase && WORKFLOW_PHASES.includes(phase) ? { ...workflow, phase } : workflow
}

// Apply one structured subagent result to lifecycle state and advance only on
// explicit evidence; absent output never completes a gate. Without an
// established workflow there is nothing to advance, so the state stays null.
function recordWorkflowEvidence(workflow, evidence, role = "subagent") {
  if (!workflow || !evidence || !WORKFLOW_PHASES.includes(evidence.phase || workflow.phase)) return workflow
  if (workflow.risk === "release-sensitive" && !evidence.diffIdentity) return workflow
  if (workflow.diffIdentity && evidence.diffIdentity !== workflow.diffIdentity) return workflow
  if (!workflow.diffIdentity && evidence.diffIdentity) workflow = { ...workflow, diffIdentity: evidence.diffIdentity }
  const phase = evidence.phase || workflow.phase
  const requiredPhases = workflow.requiredPhases || []
  const phaseIndex = requiredPhases.indexOf(phase)
  const completedGates = new Set(workflow.completedGates || [])
  const unresolvedFindings = [...(workflow.unresolvedFindings || [])]
  // RESEARCH records optional evidence. Every mandatory gate needs its earlier
  // gates first, so a copied marker cannot promote a release prematurely.
  const resolvesFindings = phase === "ITERATE" && unresolvedFindings.length > 0
  const predecessorsComplete = phase === "RESEARCH" || resolvesFindings || (phaseIndex >= 0
    && requiredPhases.slice(0, phaseIndex).every((candidate) => completedGates.has(candidate)))
  if (!predecessorsComplete) return workflow
  let nextPhase = workflow.phase
  let releaseStatus = workflow.releaseStatus

  if (evidence.status === "PASS") {
    if (["AUDIT", "RELEASE_GATE"].includes(phase) && unresolvedFindings.length > 0) return workflow
    completedGates.add(phase)
    if (phase === "ITERATE") {
      unresolvedFindings.length = 0
      completedGates.delete("VALIDATE")
    }
    const nextRequired = (workflow.requiredPhases || []).find((candidate) => !completedGates.has(candidate))
    nextPhase = nextRequired || "DONE"
    if (phase === "RELEASE_GATE") releaseStatus = "RELEASE"
  } else if (evidence.status === "FINDINGS") {
    if (phase === "VALIDATE") completedGates.delete("VALIDATE")
    unresolvedFindings.push({ role, phase, status: evidence.status })
    nextPhase = "ITERATE"
  } else {
    nextPhase = "BLOCKED"
    releaseStatus = "BLOCKED"
  }

  return {
    ...workflow,
    phase: nextPhase,
    completedGates: [...completedGates],
    subagents: [...(workflow.subagents || []), { role, phase, status: evidence.status }],
    unresolvedFindings,
    releaseStatus,
  }
}

async function pathExists(target) {
  try { await fs.access(target); return true } catch { return false }
}

async function findSkillFiles(root) {
  const results = []
  const entries = await fs.readdir(root, { withFileTypes: true })
  for (const entry of entries) {
    const entryPath = path.join(root, entry.name)
    if (entry.isDirectory()) { results.push(...(await findSkillFiles(entryPath))); continue }
    if (entry.isFile() && entry.name === "SKILL.md") results.push(entryPath)
  }
  return results
}

// Strip the ask- prefix so routing keeps using the nice bare skill name while the native id stays ask-<name>.
function toBareSkillName(skillId) {
  return typeof skillId === "string" ? skillId.replace(/^ask-/, "") : skillId
}

async function loadSkills(pathsToScan) {
  const files = []
  for (const skillPath of pathsToScan) {
    if (!(await pathExists(skillPath))) continue
    files.push(...(await findSkillFiles(skillPath)))
  }
  const skills = []
  for (const filePath of files) {
    const content = await fs.readFile(filePath, "utf8")
    const frontmatter = parseFrontmatter(content)
    const id = (frontmatter.name || path.basename(path.dirname(filePath))).trim()
    const name = toBareSkillName(id)
    const description = (frontmatter.description || "").trim()
    const triggers = normalizeStringList(frontmatter.triggers)
    const isDefault = parseBooleanField(frontmatter.default)
    const executionTier = parseExecutionTier(frontmatter.execution_tier)
    const delegationDefault = parseDelegationMode(frontmatter.delegation_default)
    if (!name || !description) continue
    skills.push({ id, name, description, triggers, isDefault, executionTier, delegationDefault, filePath })
  }
  return skills.sort((left, right) => left.name.localeCompare(right.name))
}

function findSkill(skills, name) {
  return skills.find((skill) => skill.name === name)
}

// Accept only skills owned by this kit, identified by their canonical ASK directory.
function isAskSkill(skill) {
  if (typeof skill?.name !== "string" || !ASK_SKILL_NAMES.has(skill.name)) return false
  return typeof skill.filePath === "string"
    && path.basename(path.dirname(skill.filePath)) === `ask-${skill.name}`
}

// Resolve the shared skill root; ASK_SKILLS_DIR overrides the default so installs and tests can relocate it.
function askSkillsRoot() {
  return process.env.ASK_SKILLS_DIR ? path.resolve(process.env.ASK_SKILLS_DIR) : path.join(os.homedir(), ".agents", "skills")
}

// Name the SKILL.md for one ASK skill under the shared root; the default root keeps its portable `~/` form.
function askSkillFileRef(skillName) {
  return process.env.ASK_SKILLS_DIR
    ? path.join(askSkillsRoot(), `ask-${skillName}`, "SKILL.md")
    : `~/.agents/skills/ask-${skillName}/SKILL.md`
}

// Render the exact file-read action that loads one ASK skill. The path is backtick-quoted so a
// directory with spaces (a Windows profile, a plugin cache) stays one unambiguous token.
function skillReadAction(skillName, skillFile = askSkillFileRef(skillName)) {
  return `Read \`${skillFile}\``
}

// Resolve a file path to the ASK skill it canonically loads, or "" when it is not `ask-<name>/SKILL.md`
// directly under one of the trusted roots. Real paths on both sides defeat `..` and symlink escapes.
function askSkillNameFromPath(filePath, roots) {
  if (typeof filePath !== "string" || !filePath.trim()) return ""
  const requestedPath = filePath.startsWith("~/") ? path.join(os.homedir(), filePath.slice(2)) : path.resolve(filePath)
  for (const root of roots) {
    try {
      const relativeFile = path.relative(fsSync.realpathSync(root), fsSync.realpathSync(requestedPath))
      if (!relativeFile || relativeFile.startsWith(`..${path.sep}`) || path.isAbsolute(relativeFile)) continue
      const match = /^ask-([a-z0-9-]+)\/SKILL\.md$/.exec(relativeFile.split(path.sep).join("/"))
      if (match && ASK_SKILL_NAMES.has(match[1])) return match[1]
    } catch {
      // The next root may contain the requested file.
    }
  }
  return ""
}

// Check whether a native skill invocation belongs to this kit's canonical roster.
function isAskSkillName(skillName) {
  return typeof skillName === "string" && ASK_SKILL_NAMES.has(skillName)
}

function agentTierForExecutionTier(executionTier) {
  switch (executionTier) {
    case "light": return "mini"
    case "deep": return "xhigh"
    default: return "default"
  }
}

function buildExecutionProfile(matchedSkill, query) {
  if (!matchedSkill) return null
  let executionTier = matchedSkill.executionTier || "standard"
  let delegationMode = matchedSkill.delegationDefault || "auto"
  if (executionTier === "light" && delegationMode === "auto") delegationMode = "prefer-subagent"
  if (executionTier === "deep" && delegationMode === "auto") delegationMode = "owner-only"
  return { executionTier, agentTier: agentTierForExecutionTier(executionTier), delegationMode, matchedSkill: matchedSkill.name }
}

const OVERVIEW_ROWS = [
  { label: "Deep research complex, contested, high-stakes questions", skill: SKILL_DEEP_RESEARCH },
  { label: "Research facts, sources, or current state",          skill: SKILL_RESEARCH },
  { label: "Clarify scope, plan ambiguous work",       skill: SKILL_INTAKE },
  { label: "Debug bug, crash, failing test, error",    skill: SKILL_DEBUGGING },
  { label: "Review code changes before handoff",       skill: SKILL_CODE_REVIEW },
  { label: "Verify claim, prove it works",             skill: SKILL_VERIFICATION },
  { label: "Summarize changes, walk through code, re-pitch", skill: SKILL_SUMMARY },
  { label: "Hand off to a fresh agent or session",     skill: SKILL_HANDOFF },
  { label: "Audit, refactor, reduce tech debt",        skill: SKILL_IMPROVE },
  { label: "Reflect on session, file improvement",     skill: SKILL_SESSION_REVIEW },
  { label: "Coordinate multi-agent, parallel tasks",   skill: SKILL_AGENT_WORKFLOWS },
  { label: "Create or revise a skill",                 skill: SKILL_WRITE_SKILL },
  { label: "Draw or animate pixel art, sprites",       skill: SKILL_PIXEL_ART },
  { label: "Design or polish UI/UX",                   skill: SKILL_DESIGN },
  { label: "Migrate or consolidate repository documentation", skill: SKILL_DOCUMENTATION },
  { label: "Write text that reads human, not AI",      skill: SKILL_TEXT_WRITING },
  { label: "Instrument logging, metrics, tracing, alerting", skill: SKILL_OBSERVABILITY },
  { label: "Normal software work (default)",           skill: SKILL_DEVELOP },
]

// Render the canonical decision-tree rows as plain hint lines so every surface
// that mirrors the tree (plugin blocked-tool message, docs checks) derives
// from OVERVIEW_ROWS instead of keeping its own copy in sync.
function routingHintLines() {
  return OVERVIEW_ROWS.map((row) => `  ${row.label} → ${row.skill}`)
}

// Render the shared review/guard nudges once so both hosts derive identical
// wording while each passes the file-read form supported by its router.
function reviewNudgeLines(sessionState, loadCall) {
  const interactionsSinceLoad = sessionState.interactionCountSinceSkillLoad || 0
  const lines = []
  if (sessionState.needsCodeReview) {
    lines.push(`→ Code edited — ${loadCall(SKILL_CODE_REVIEW)} before claiming done`)
  }
  if (sessionState.needsDesignReview) {
    lines.push(`→ Design produced — ${loadCall(SKILL_DESIGN_REVIEW)} filters AI defaults before showing`)
  }
  if (interactionsSinceLoad >= INTERACTION_GUARD_THRESHOLD && (sessionState.skillsLoadedCount || 0) === 0) {
    lines.push(`→ Working through 5 actions without a loaded skill — ${loadCall(SKILL_DEVELOP)} sets workflow guardrails`)
  }
  if (sessionState.shouldCaptureImprovement) {
    lines.push(`→ Improvement found? ${loadCall(SKILL_SESSION_REVIEW)} to file issue`)
  }
  return lines
}

// Render the first-session decision tree with the host's router-only file-read action.
function buildSkillOverview(sessionState, readSkill = skillReadAction) {
  const skillsLoaded = (sessionState.skillsLoadedCount || 0) > 0
  const lines = [
    "╌ Agent Skills Kit ╌",
    skillsLoaded
      ? "Decision tree — read the selected workflow file before continuing:"
      : "Read the matching workflow file before tools:",
    "",
  ]
  lines.push(...workflowHintLines(sessionState.workflow), "")
  // Keep internal develop fallback separate from actionable user suggestions.
  const hasSpecificMatch = (sessionState.matchedSkills || []).some(({ name }) => name !== SKILL_DEVELOP)
  const visibleRows = OVERVIEW_ROWS.filter((row) => row.skill !== SKILL_DEVELOP || (!skillsLoaded && !hasSpecificMatch))
  for (const row of visibleRows) {
    lines.push(`  ${row.label} → ${row.skill}`)
  }
  const matched = sessionState.matchedSkills || []
  if (matched.length > 0) {
    lines.push("")
    lines.push(`Active: ${matched.map(s => s.name).join("+")}${sessionState.executionProfile ? ` (${sessionState.executionProfile.executionTier}/${sessionState.executionProfile.delegationMode})` : ""}`)
  }
  lines.push(...reviewNudgeLines(sessionState, readSkill))
  return lines.join("\n")
}

// Render only live routing state after OpenCode has completed its first-prompt audit.
function buildCompactSkillOverview(sessionState, readSkill = skillReadAction) {
  const lines = ["╌ Agent Skills Kit ╌", ...workflowHintLines(sessionState.workflow)]
  const loadedSkills = sessionState.loadedSkills || []
  if (loadedSkills.length > 0) {
    const activeMatch = (sessionState.matchedSkills || []).find((skill) => loadedSkills.includes(skill.name))
    const profile = activeMatch ? sessionState.executionProfile : null
    lines.push(`Active: ${loadedSkills.join("+")}${profile ? ` (${profile.executionTier}/${profile.delegationMode})` : ""}`)
  }
  lines.push(...reviewNudgeLines(sessionState, readSkill))
  return lines.join("\n")
}

function cascadeRoute(query, skills, sessionState) {
  const q = query.trim().toLowerCase()
  if (!q) {
    const fallback = findSkill(skills, SKILL_DEVELOP)
    return { matchedSkills: fallback ? [fallback] : [], executionProfile: buildExecutionProfile(fallback, "") }
  }
  const tryRoute = (phrases, name) => {
    if (matchingPhrases(q, phrases).length === 0) return null
    const skill = findSkill(skills, name)
    if (!skill) return null
    return { matchedSkills: [skill], executionProfile: buildExecutionProfile(skill, q) }
  }
  const isDocumentationRequest = matchingPhrases(q, DOCUMENTATION_PHRASES).length > 0
  const isDocumentationFinalCheck = isDocumentationRequest
    && (matchingPhrases(q, REVIEW_PHRASES).length > 0
      || (matchingPhrases(q, COMPLETION_PHRASES).length > 0 && matchingPhrases(q, DOCUMENTATION_ACTION_PHRASES).length === 0))
  return (
    (describesFailure(q) ? tryRoute(BUG_PHRASES, SKILL_DEBUGGING) : null) || // 1. Execute (only when a failure is described)
    tryRoute(IMPROVE_PHRASES, SKILL_IMPROVE) ||                // 2. Improve
    tryRoute(LARGE_BRIEF_PHRASES, SKILL_INTAKE) ||             // 3. Start (large brief)
    tryRoute(EXPLICIT_DEEP_RESEARCH_PHRASES, SKILL_DEEP_RESEARCH) || // 4. Research
    (isDocumentationRequest && !isDocumentationFinalCheck
      ? tryRoute(WRITE_SKILL_PHRASES, SKILL_WRITE_SKILL) || tryRoute(DOCUMENTATION_PHRASES, SKILL_DOCUMENTATION)
      : null) ||
    (!isDocumentationFinalCheck ? tryRoute(AMBIGUITY_PHRASES, SKILL_INTAKE) : null) || // 6. Start
    tryRoute(COMPARATIVE_DEEP_RESEARCH_PHRASES, SKILL_DEEP_RESEARCH) || // 7. Research
    tryRoute(RESEARCH_PHRASES, SKILL_RESEARCH) ||              // 8. Research
    tryRoute(HANDOFF_PHRASES, SKILL_HANDOFF) ||                // 8a. Validate (handoff brief, before completion claims)
    tryRoute(SUMMARY_PHRASES, SKILL_SUMMARY) ||                // 8b. Validate (owner-facing summary, before code review)
    tryRoute(DESIGN_REVIEW_PHRASES, SKILL_DESIGN_REVIEW) ||    // 9a. Product (before code review)
    tryRoute(REVIEW_PHRASES, SKILL_CODE_REVIEW) ||             // 9. Validate
    (sessionState.needsCodeReview && (() => {
      if (!hasPhraseSignal(q, COMPLETION_PHRASES)) return null
      const primary = findSkill(skills, SKILL_CODE_REVIEW)
      if (!primary) return null
      const secondary = findSkill(skills, SKILL_VERIFICATION)
      return {
        matchedSkills: secondary ? [primary, secondary] : [primary],
        executionProfile: buildExecutionProfile(primary, q),
      }
    })()) ||
    tryRoute(COMPLETION_PHRASES, SKILL_VERIFICATION) ||        // 10. Validate
    tryRoute(SESSION_REVIEW_PHRASES, SKILL_SESSION_REVIEW) ||  // 11. Improve
    tryRoute(AGENT_PHRASES, SKILL_AGENT_WORKFLOWS) ||          // 12. Coordinate
    tryRoute(WRITE_SKILL_PHRASES, SKILL_WRITE_SKILL) ||        // 13. Coordinate
    tryRoute(PIXEL_ART_PHRASES, SKILL_PIXEL_ART) ||            // 13a. Product (before design: the more specific drawing work)
    tryRoute(DESIGN_PHRASES, SKILL_DESIGN) ||                  // 14. Product
    tryRoute(TEXT_WRITING_PHRASES, SKILL_TEXT_WRITING) ||      // 15. Product
    tryRoute(OBSERVABILITY_PHRASES, SKILL_OBSERVABILITY) ||    // 16. Operate
    (() => {                                                   // 17. Execute (default)
      const fallback = findSkill(skills, SKILL_DEVELOP)
      return { matchedSkills: fallback ? [fallback] : [], executionProfile: buildExecutionProfile(fallback, q) }
    })()
  )
}

function trimSessionCache(cache, maxEntries) {
  while (cache.size > maxEntries) {
    const oldestKey = cache.keys().next().value
    if (!oldestKey) return
    cache.delete(oldestKey)
  }
}

function setSessionState(cache, sessionID, updates) {
  if (!sessionID) return null
  const current = cache.get(sessionID) || createEmptySessionState()
  const next = { ...current, ...updates }
  cache.delete(sessionID)
  cache.set(sessionID, next)
  trimSessionCache(cache, MAX_SESSION_CACHE)
  return next
}

function getSessionState(cache, sessionID) {
  if (!sessionID) return createEmptySessionState()
  return cache.get(sessionID) || createEmptySessionState()
}

module.exports = {
  describesFailure,
  CODE_EDIT_TOOL_IDS, CODE_WORK_TOOL_IDS, DEFAULT_MAX_HINTS, DEFAULT_MAX_LISTED_SKILLS,
  INTERACTION_GUARD_THRESHOLD, RECENT_TOOL_MAX,
  VALID_DELEGATION_MODES, VALID_EXECUTION_TIERS,
  WORKFLOW_PHASES, WORKFLOW_RISK_LEVELS,
  SKILL_AGENT_WORKFLOWS, SKILL_CODE_REVIEW, SKILL_DEBUGGING,
  SKILL_SESSION_REVIEW, SKILL_IMPROVE, SKILL_DEVELOP, SKILL_INTAKE, SKILL_DESIGN,
  SKILL_VERIFICATION, SKILL_WRITE_SKILL, SKILL_SUMMARY, SKILL_HANDOFF, COMPLETION_PHRASES, SKILL_DESIGN_REVIEW,
 SKILL_TEXT_WRITING, SKILL_DOCUMENTATION, SKILL_RESEARCH, SKILL_DEEP_RESEARCH, SKILL_OBSERVABILITY, SKILL_PIXEL_ART, REVIEW_COMPLETION_MARKER, hasReviewCompletionSignal, hasTerminalReviewCompletion, parseReviewCompletion, reviewCompletionMatches, reviewEvidenceAccepted, blockWorkflowForMissingDiffIdentity, reviewModeForRisk,
  buildSkillOverview, buildCompactSkillOverview, cascadeRoute, buildExecutionProfile, buildRoutingStatus, pendingReviewRequirements, activeSkillEntries, skillDisplayName, loadSkills, reviewNudgeLines,
  createEmptySessionState, getSessionState, setSessionState,
    findSkill, isAskSkill, isAskSkillName, ASK_SKILL_NAMES, askSkillsRoot, askSkillFileRef, skillReadAction, askSkillNameFromPath, hasPhraseSignal, matchingPhrases, routingHintLines, isProseFilePath, isMechanicalEditPath,
    classifyWorkflowRisk, hasWorkflowRiskSignal, workflowRiskRank, requiredWorkflowPhases, buildWorkflowState, invalidateWorkflowForDiff, workflowRequiresReview, workflowHintLines, parseWorkflowEvidence, workflowForSkill, recordWorkflowEvidence,
  TEST_POLICY, toBareSkillName, stripFrontmatter, toSingleLine, normalizeStringList,
  parseBooleanField, parseFrontmatter, unique,
}
