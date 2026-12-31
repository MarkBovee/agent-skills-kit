#!/usr/bin/env node
// Verify the plan status parser at its public boundary: frontmatter, checkboxes, gate ledger, and the no-frontmatter fallback.

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const { parsePlan, activePlanLine, listPlans, renderOverview } = require("./plan-status")

const failures = []

// Record one failed expectation without stopping the remaining checks.
function expect(condition, message) {
  if (condition) {
    console.log(`OK: ${message}`)
    return
  }
  failures.push(message)
  console.error(`FAIL: ${message}`)
}

const sample = [
  "---",
  "status: active   # active | done | parked",
  "branch: feat/x",
  "base: abc1234",
  "---",
  "# Plan",
  "- [x] 1. first",
  "  - [ ] 2. second **item**",
  "- [ ] 3. third",
  "",
  "## Gate ledger",
  "",
  "| Gate | Result | By | Diff |",
  "|---|---|---|---|",
  "| review | PASS | independent | abc1234 |",
  "",
  "## Other",
  "- [x] not counted? yes counted",
].join("\n")

const plan = parsePlan(sample)
expect(plan.title === "Plan" && parsePlan("# Plan: Ship it\n").title === "Ship it" && parsePlan("- [ ] x\n").title === "", "title is the first # heading without a Plan: label")
expect(plan.status === "active" && plan.branch === "feat/x" && plan.base === "abc1234", "frontmatter is read, trailing comment stripped")
expect(plan.done === 2 && plan.total === 4, "checkboxes count at any depth")
expect(plan.nextItem === "2. second **item**", "next item is the first open checkbox")
expect(plan.gates.length === 1 && plan.gates[0].result === "PASS" && plan.gates[0].diff === "abc1234", "gate ledger rows skip header and separator")
expect(activePlanLine({ path: "plans/x.md", ...plan }).startsWith("Active plan: plans/x.md — 2/4 done, next: 2."), "active plan line carries counts and next item")

const bare = parsePlan("# Plan\n- [ ] only\n")
expect(bare.status === "unknown" && bare.total === 1 && bare.gates.length === 0, "a plan without frontmatter has status unknown")
expect(parsePlan("---\nstatus: done\n---\n").status === "done", "status done is recognised")

const sliced = parsePlan("# Plan\n- [x] loose\n## Checklist\n### Slice 1\n- [x] a\n- [ ] b\n### Slice 2\n- [ ] c\n## Gate ledger\n")
expect(JSON.stringify(sliced.groups) === JSON.stringify([
  { title: "", done: 1, total: 1, items: [{ text: "loose", done: true }] },
  { title: "Slice 1", done: 1, total: 2, items: [{ text: "a", done: true }, { text: "b", done: false }] },
  { title: "Slice 2", done: 0, total: 1, items: [{ text: "c", done: false }] },
]), "groups count and list items per nearest heading, headings without items are left out")

const fenced = parsePlan("## Real\n- [ ] one\n```md\n## Not a slice\n- [ ] not an item\n```\n- [x] two\n")
expect(fenced.total === 2 && fenced.groups.length === 1 && fenced.groups[0].title === "Real", "headings and checkboxes inside code fences are ignored")

// Parse the linked issues of a plan whose frontmatter holds the given `issues:` value.
function issuesOf(value) {
  return parsePlan(`---\nstatus: active\nissues: ${value}\n---\n- [ ] a\n`).issues
}

const issueUrl = "https://github.com/acme/app/issues/7"
const issueCases = [
  ["207", ["207"]],
  ["#211, #212   # both reported today", ["211", "212"]],
  ["211, 212 #note", ["211", "212"]],
  ['"#207"', ["207"]],
  ["[211, 212]", ["211", "212"]],
  [`207, ${issueUrl}#issuecomment-1`, ["207", issueUrl]],
  ["211, not an issue, 212", ["211", "212"]],
  ["211, #211", ["211"]],
  ["1,2,3,4,5,6,7,8,9,10,11", ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]],
  ["http://a.example/1, https://user:secret@a.example/1, https://a.example/\u001b[2J", []],
  [`https://a.example/${"x".repeat(300)}`, []],
  ["", []],
  ["# none yet", []],
]
for (const [value, expected] of issueCases) {
  expect(JSON.stringify(issuesOf(value)) === JSON.stringify(expected), `issues: ${JSON.stringify(value.slice(0, 60))} reads as ${JSON.stringify(expected)}`)
}
expect(plan.issues.length === 0 && bare.issues.length === 0, "a plan without issues has an empty list")

// Render the active plan line for a one-item plan with the given `issues:` value.
function lineWithIssues(value) {
  return activePlanLine({ path: "plans/x.md", ...parsePlan(`---\nissues: ${value}\n---\n- [ ] a\n`) })
}

const plainLine = "Active plan: plans/x.md — 0/1 done, next: a"
expect(lineWithIssues("") === plainLine, "the active plan line is unchanged without issues")
expect(lineWithIssues("211") === `${plainLine} (issue 211: read its current status before continuing)`, "one issue is named with the instruction to read it")
expect(lineWithIssues("211, 212") === `${plainLine} (issue 211, issue 212: read their current status before continuing)`, "two issues are both named")
expect(lineWithIssues("1, 2, 3, 4") === `${plainLine} (issue 1, issue 2, issue 3 +1 more: read their current status before continuing)`, "a fourth issue is counted, not named")

// Run the CLI on a fixture directory and return its stdout.
function runCli(args) {
  return spawnSync(process.execPath, [path.join(__dirname, "plan-status.js"), ...args], { encoding: "utf8" }).stdout
}

const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), "ask-plan-status-"))
try {
  fs.mkdirSync(path.join(fixtureDir, "plans"))
  fs.writeFileSync(path.join(fixtureDir, "plans", "x.md"), "---\nstatus: active\n---\n### Slice 1\n- [x] a\n- [ ] **Title.** long text\n")
  const text = runCli([fixtureDir])
  expect(text === "plans/x.md [active] 1/2 done\n  next: Title.\n  last gate: none recorded\n  drift: base unknown\n", "text output without --json is unchanged")
  const parsed = JSON.parse(runCli(["--json", fixtureDir]))
  const [jsonPlan] = parsed.plans
  expect(jsonPlan.path === "plans/x.md" && jsonPlan.done === 1 && jsonPlan.total === 2, "--json carries path and counts")
  expect(jsonPlan.nextItem === "**Title.** long text" && jsonPlan.drift === "base unknown", "--json keeps the raw next item and adds drift")
  expect(jsonPlan.groups.length === 1 && jsonPlan.groups[0].title === "Slice 1", "--json carries the slice groups")
  const linkedDir = path.join(fixtureDir, "linked")
  fs.mkdirSync(path.join(linkedDir, "plans"), { recursive: true })
  fs.writeFileSync(path.join(linkedDir, "plans", "x.md"), "---\nstatus: active\nissues: 211, 212\n---\n- [ ] a\n")
  expect(runCli([linkedDir]) === "plans/x.md [active] 0/1 done\n  issues: issue 211, issue 212\n  next: a\n  last gate: none recorded\n  drift: base unknown\n", "the text overview lists the linked issues")
  expect(JSON.stringify(JSON.parse(runCli(["--json", linkedDir])).plans[0].issues) === '["211","212"]', "--json carries the linked issues")
  fs.mkdirSync(path.join(fixtureDir, "plans", "folder.md"))
  fs.mkdirSync(path.join(fixtureDir, "scripts"))
  fs.writeFileSync(path.join(fixtureDir, "scripts", "here.js"), "")
  fs.writeFileSync(path.join(fixtureDir, "plans", "y.md"), "---\nstatus: active\n---\n- [ ] edit `scripts/here.js:3` and `scripts/gone.js`, not `tool.call`, `try/finally`, `~/x/y.md`, `plans/<slug>.md`\n")
  const refsJson = JSON.parse(runCli(["--json", fixtureDir]))
  expect(refsJson.plans.length === 2, "a directory named like a plan drops out alone instead of emptying the list")
  // Pick the plan with the reference cases.
  const yPlan = refsJson.plans.find((one) => one.path === "plans/y.md")
  expect(JSON.stringify(yPlan.missingRefs) === JSON.stringify(["scripts/gone.js"]), "missing refs list only repo paths that are gone, ignoring code, home, and placeholders")
  expect(runCli([fixtureDir]).includes("  missing refs: scripts/gone.js\n"), "the text overview names missing refs")
  // A path written from a subfolder resolves against the deeper file; git is what lists the repository.
  spawnSync("git", ["init", "-q"], { cwd: fixtureDir })
  fs.mkdirSync(path.join(fixtureDir, "src", "pkg", "modules"), { recursive: true })
  fs.writeFileSync(path.join(fixtureDir, "src", "pkg", "modules", "deep.py"), "")
  fs.writeFileSync(path.join(fixtureDir, "plans", "z.md"), "- [ ] `modules/deep.py`, `pkg/modules/`, `modules/absent.py`, `kg/modules/deep.py`\n")
  // Pick the plan with the subfolder cases.
  const zPlan = JSON.parse(runCli(["--json", fixtureDir])).plans.find((one) => one.path === "plans/z.md")
  expect(JSON.stringify(zPlan.missingRefs) === JSON.stringify(["modules/absent.py", "kg/modules/deep.py"]), "a path written relative to a subfolder is not reported as gone")
} finally {
  fs.rmSync(fixtureDir, { recursive: true, force: true })
}

// A repository that keeps its plans outside plans/ points the overview there through .ask.json.
const repo = fs.mkdtempSync(path.join(os.tmpdir(), "ask-plans-"))
try {
  fs.mkdirSync(path.join(repo, "docs"))
  fs.writeFileSync(path.join(repo, "docs", "auth-plan.md"), "---\nstatus: active\n---\n- [ ] 1. first\n")
  fs.writeFileSync(path.join(repo, "docs", "readme.md"), "# not a plan\n")
  expect(listPlans(repo).length === 0 && renderOverview(repo, []).includes("plans/*.md") && renderOverview(repo, []).includes(".ask.json"), "an empty overview names where it looked and how to configure it")
  fs.writeFileSync(path.join(repo, ".ask.json"), JSON.stringify({ plans: ["docs/*-plan.md", "../*.md"] }))
  const plans = listPlans(repo)
  expect(plans.length === 1 && plans[0].path === "docs/auth-plan.md" && plans[0].status === "active", "configured globs find a plan outside plans/ and ignore unsafe globs")
  fs.writeFileSync(path.join(repo, "docs", `${"a".repeat(200)}.md`), "# long name\n")
  fs.writeFileSync(path.join(repo, ".ask.json"), JSON.stringify({ plans: [`docs/${"*a".repeat(20)}*b.md`] }))
  const startedAt = Date.now()
  expect(listPlans(repo).length === 0 && Date.now() - startedAt < 1000, "stacked wildcards match in bounded time")
  const hostile = activePlanLine({ path: "plans/\u001bx.md", ...parsePlan("- [ ] item \u001b[2J\u0007\n") })
  expect(!/[\u0000-\u001f\u007f-\u009f]/.test(hostile), "the active plan line carries no terminal control characters")
} finally {
  fs.rmSync(repo, { recursive: true, force: true })
}

if (failures.length > 0) {
  console.error(`\n${failures.length} plan-status check(s) failed.`)
  process.exit(1)
}
console.log("\nPlan status checks passed.")
