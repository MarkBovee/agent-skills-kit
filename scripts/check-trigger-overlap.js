#!/usr/bin/env node
// Verify that no trigger string is shared across skills and that the
// cascade routing produces the expected skill for a fixed set of
// canonical queries. Exits non-zero on any failure.

const path = require("node:path")
const {
  cascadeRoute,
  loadSkills,
} = require("../core/router-core")

const SKILLS_PATH = path.resolve(__dirname, "..", "skills")

// Each entry asserts the cascade top match for the query is the expected skill.
const ROUTING_CASES = [
  // Research
  ["research this API behavior", "research"],
  ["compare sources for this technology", "research"],
  ["perform an exhaustive research of protocol behavior", "deep-research"],
  ["deep research: compare against upstream", "deep-research"],
  ["investigate all open issues comprehensively", "deep-research"],
  ["complex contested high-stakes research", "deep-research"],
  ["research protocol behavior exhaustively", "deep-research"],
  ["compare local and upstream implementations", "deep-research"],
  ["debug a protocol behavior regression", "debugging"],
  ["page(items, 1, 2) returns the wrong items, find the cause", "debugging"],
  ["the parser started failing after the merge", "debugging"],
  // Former repo-specific triggers must not pull ordinary prompts into debugging.
  ["we are storing the session in redis, add a ttl", "develop"],
  ["none of the helpers have docs yet, add them", "develop"],
  ["investigate current state of production crash", "debugging"],
  ["deep research this production crash", "debugging"],
  ["audit protocol behavior", "improve"],
  ["audit open issues comprehensively", "improve"],
  ["research this protocol behavior", "research"],
  ["perform multi-source research across source code and standards", "deep-research"],
  ["run multi-source research with conflicting evidence", "deep-research"],
  ["deep research migration", "deep-research"],
  ["complex contested high-stakes question", "deep-research"],
  ["investigate this complex question", "deep-research"],
  ["research this complex compatibility issue", "deep-research"],
  ["research this compatibility issue using multiple sources, local code, upstream docs, and history", "deep-research"],
  // Start — intake
  ["brainstorm", "intake"],
  ["plan dit werk", "intake"],
  ["start planning", "intake"],
  ["what should we build", "intake"],
  ["ambiguous scope", "intake"],
  ["multiple issues with maximum compatibility", "intake"],
  ["plan an end-to-end implementation", "intake"],
  ["grill me on this plan", "intake"],
  ["stress-test this plan before we start", "intake"],
  // Validate — summary and handoff
  ["summarize the changes you made", "summary"],
  ["what did you change in the parser", "summary"],
  ["wait what, explain that simpler", "summary"],
  ["walk me through the retry logic", "summary"],
  ["write a handoff document for the next session", "handoff"],
  ["my context is full, hand over to a fresh agent", "handoff"],
  ["this is ready for handoff", "verification"],
  // Execute — debugging
  ["fix this bug", "debugging"],
  ["start debugging", "debugging"],
  ["debuggen", "debugging"],
  ["crash in production", "debugging"],
  // Validate — code-review
  ["review my pr", "code-review"],
  ["check this diff", "code-review"],
  ["code review deze code", "code-review"],
  // Validate — verification
  ["done with task", "verification"],
  ["klaar", "verification"],
  ["verifiëren", "verification"],
  ["verify this works", "verification"],
  ["ready to handoff", "verification"],
  ["wrap up", "verification"],
  // Improve — refactor
  ["refactor this", "improve"],
  ["audit codebase", "improve"],
  ["refactoren", "improve"],
  ["opschonen", "improve"],
  ["tech debt audit", "improve"],
  // Improve — session-review
  ["retrospective", "session-review"],
  ["create issue", "session-review"],
  ["retro", "session-review"],
  ["file an issue", "session-review"],
  // Product — design-review wins over code review for design and copy checks
  ["does this look ai-generated? review it", "design-review"],
  ["review this design before we ship", "design-review"],
  ["review the frontend code changes in this PR", "code-review"],
  ["review the UI tests", "code-review"],
  // Coordinate — agent-workflows
  ["multi-agent coordination", "agent-workflows"],
  ["parallel work", "agent-workflows"],
  // Coordinate — write-skill
  ["create skill", "write-skill"],
  ["skill gap", "write-skill"],
  ["write skills", "write-skill"],
  ["create skill for documentation migration", "write-skill"],
  // Repository-wide migration has a dedicated workflow; routine docs edits do not.
  ["plan a documentation migration", "documentation"],
  ["consolidate repository documentation", "documentation"],
  ["documentatie herstructureren", "documentation"],
  ["herschrijf en herorden de documentatie", "documentation"],
  ["review the documentation migration", "code-review"],
  ["documentation migration is done, verify it", "verification"],
  ["consolidate repository documentation and verify the links", "documentation"],
  // Product — design
  ["design a ui", "design"],
  ["redesign this page", "design"],
  ["polish the frontend", "design"],
  // Product — pixel-art: drawing work, ahead of design; skill authoring and generic pixel work keep their own route.
  ["draw this house as pixel art", "pixel-art"],
  ["make a sprite of my car", "pixel-art"],
  ["create an isometric pixel art cutaway", "pixel-art"],
  ["draw a 2.5d volumetric workshop scene", "pixel-art"],
  ["make an isometric scene in pixel art", "pixel-art"],
  ["draw an isometric building", "pixel-art"],
  ["draw a cutaway in pixel art", "pixel-art"],
  ["add volumetric fog to my 3d game", "develop"],
  ["redesign this page with volumetric lighting", "design"],
  ["create an isometric scene in unity", "develop"],
  ["create skill for pixel art", "write-skill"],
  ["fix the pixel ratio in the header", "develop"],
  // Product — text-writing
  ["make this sound human", "text-writing"],
  ["write a tweet", "text-writing"],
  ["draft email", "text-writing"],
  ["anti-slop", "text-writing"],
  // Product — text-writing: explicit mentions and Dutch prose phrases route here.
  ["schrijf de teksten voor de readme", "text-writing"],
  ["gebruiken we de text-writing skill hiervoor", "text-writing"],
  // Product — text-writing: README and docs prompts are not routed by phrase; code plus a docs clause stays with develop and its worker.
  ["implement the retry feature and write the docs", "develop"],
  ["add retry logic to the client and write the docs", "develop"],
  ["implement it and write the docs", "develop"],
  ["rewrite the docs for this library", "develop"],
  // Start — intake: prompts that used to open the retired spec skill now open intake.
  ["specify requirements for the import feature", "intake"],
  ["design brief", "intake"],
  // Product — text-writing: reading or looking something up in the docs keeps its own route.
  ["read the README for the install steps", "develop"],
  ["look in the docs for the retry option", "develop"],
  // Operate — observability
  ["add metrics to the payment service", "observability"],
  ["set up monitoring alerts", "observability"],
  ["instrument this feature", "observability"],
  ["add logging to the handler", "observability"],
  ["how do we observe our service", "observability"],
  ["alert rule for high p95", "observability"],
  // Operate — observability: generic operational terms must NOT hijack the route
  ["rename the metrics variable", "develop"],
  ["add a metrics column to the report", "develop"],
  ["watch this service", "develop"],
  ["tracing the user journey", "develop"],
  ["dashboard for the store", "develop"],
  ["logging library choice", "develop"],
  ["telemetry consent checkbox", "develop"],
  ["alert the user with a toast", "develop"],
  ["plan our observability", "intake"],
  // Default
  ["hello world", "develop"],
  ["bump version", "develop"],
  ["continue working", "develop"],
]

// Detect any trigger string that appears in more than one skill.
function findDuplicateTriggers(skills) {
  const owners = new Map()
  for (const skill of skills) {
    for (const trigger of skill.triggers) {
      const key = trigger.toLowerCase().trim()
      if (!key) continue
      if (!owners.has(key)) owners.set(key, [])
      owners.get(key).push(skill.name)
    }
  }
  // Keep items that satisfy the local predicate.
  return [...owners.entries()].filter(([, list]) => list.length > 1)
}

// Run cascade routing checks.
function runRoutingChecks(skills) {
  const failures = []
  for (const [query, expected] of ROUTING_CASES) {
    const { matchedSkills } = cascadeRoute(query, skills, {})
    const winner = matchedSkills[0]?.name
    if (expected === null) {
      if (winner) {
        failures.push({ query, expected, winner, reason: "expected no match" })
      }
      continue
    }
    if (winner !== expected) {
      failures.push({ query, expected, winner, reason: "wrong winner" })
    }
  }
  return failures
}

// Run this script's complete validation workflow.
async function main() {
  const skills = await loadSkills([SKILLS_PATH])
  const duplicates = findDuplicateTriggers(skills)
  const failures = runRoutingChecks(skills)

  let hasError = false

  if (duplicates.length > 0) {
    hasError = true
    console.error("Duplicate triggers found across skills:")
    for (const [trigger, owners] of duplicates) {
      console.error(`  - ${JSON.stringify(trigger)} -> ${owners.join(", ")}`)
    }
  }

  if (failures.length > 0) {
    hasError = true
    console.error("Routing check failures:")
    for (const { query, expected, winner, reason } of failures) {
      const expectedLabel = expected ?? "(no match)"
      console.error(
        `  - ${JSON.stringify(query)}: expected ${expectedLabel}, got ${winner ?? "(none)"} (${reason})`,
      )
    }
  }

  // Map each item through the local transformation.
  const defaults = skills.filter((skill) => skill.isDefault).map((skill) => skill.name)
  if (defaults.length !== 1) {
    hasError = true
    console.error(`Expected exactly one default skill, found ${defaults.length}: ${defaults.join(", ") || "(none)"}`)
  }

  if (hasError) {
    process.exitCode = 1
    return
  }

  console.log(
    `OK: ${skills.length} skills loaded, ${ROUTING_CASES.length} routing checks passed, default = ${defaults[0]}, no duplicate triggers.`,
  )
}

// Handle the local asynchronous failure.
main().catch((error) => {
  console.error(error)
  process.exit(1)
})
