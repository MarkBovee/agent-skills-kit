#!/usr/bin/env node
// Behavior eval for Claude Code: runs each evals/ask-<name>.json query through `claude -p` with this
// checkout as the plugin (or without it for --baseline), then has a judge model grade the transcript
// against expected_behavior. It spends real tokens, so it is a manual tool, not a CI check. Usage:
//   node ./scripts/eval-skill-behavior.js [--model haiku|sonnet|opus] [--judge haiku] [--skill debugging,develop] [--case text] [--repeat 3]
//     [--baseline] [--allow-opus] [--max-turns 8] [--dump dir]

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")
const { createFixture, CASE_TIMEOUT_MS, INSTALLED_PLUGIN_ID, REPO_ROOT } = require("./eval-skill-activation.js")

const EVALS_DIR = path.join(REPO_ROOT, "evals")
// Built-in tools (web reads included) and no MCP servers. Bash is unrestricted and inherits the real HOME and
// credentials, so run this only in a disposable environment.
const ALLOWED_TOOLS = "Read,Glob,Grep,Edit,Write,Bash,WebSearch,WebFetch"
// Replies that mean the account ran out of quota; grading them would score a dead run as a miss.
const LIMIT_PATTERN = /hit your (?:session|usage|weekly) limit|usage limit reached|rate limit exceeded/i
// Replies that mean the CLI is not signed in; every later case would fail the same way and score as a miss.
const AUTH_PATTERN = /failed to authenticate|claude auth login|not logged in|invalid api key|oauth token has expired/i
const MAX_TRANSCRIPT_CHARS = 24000
const JUDGE_TIMEOUT_MS = 2 * 60 * 1000

// Parse the command-line flags into a typed options object with defaults.
function parseOptions(argv) {
  const options = { model: "haiku", judge: "haiku", skill: "", caseText: "", repeat: 1, baseline: false, maxTurns: 8, dumpDir: "" }
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    if (flag === "--baseline") {
      options.baseline = true
      continue
    }
    if (flag === "--allow-opus") {
      options.allowOpus = true
      continue
    }
    const value = argv[index + 1]
    if (value === undefined) throw new Error(`${flag} needs a value`)
    if (flag === "--model") options.model = value
    else if (flag === "--judge") options.judge = value
    else if (flag === "--skill") options.skill = value.replace(/ask-/g, "")
    else if (flag === "--max-turns") options.maxTurns = Number(value)
    else if (flag === "--dump") options.dumpDir = value
    else if (flag === "--case") options.caseText = value
    else if (flag === "--repeat") options.repeat = Number(value)
    else continue
    index += 1
  }
  if ((/opus/i.test(options.model) || /opus/i.test(options.judge)) && !options.allowOpus) throw new Error("Opus runs are expensive; pass --allow-opus to use it")
  if (!Number.isInteger(options.maxTurns) || options.maxTurns < 1) throw new Error("--max-turns must be a positive integer")
  if (!Number.isInteger(options.repeat) || options.repeat < 1) throw new Error("--repeat must be a positive integer")
  return options
}

// Load the selected eval files as { skill, cases } entries.
function loadEvals(skillFilter) {
  const wanted = skillFilter ? skillFilter.split(",") : []
  const entries = []
  for (const file of fs.readdirSync(EVALS_DIR).sort()) {
    const skill = file.replace(/^ask-/, "").replace(/\.json$/, "")
    if (wanted.length > 0 && !wanted.includes(skill)) continue
    entries.push({ skill, cases: JSON.parse(fs.readFileSync(path.join(EVALS_DIR, file), "utf8")) })
  }
  return entries
}

// Render one stream-json transcript as compact text: assistant prose, tool calls, and the final result.
function renderTranscript(stdout) {
  const parts = []
  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue
    let event
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    if (event.type !== "assistant") continue
    for (const block of event.message?.content || []) {
      if (block.type === "text") parts.push(`ASSISTANT: ${block.text}`)
      if (block.type === "tool_use") parts.push(`TOOL ${block.name}: ${JSON.stringify(block.input).slice(0, 300)}`)
    }
  }
  return parts.join("\n").slice(0, MAX_TRANSCRIPT_CHARS)
}

// Stop the whole run when a claude call failed outright, so a broken login or CLI never scores as skill misses.
// With `hasResultLine`, a non-zero exit after a final stream-json result line (a case that hit --max-turns) still counts as a run.
function assertRunSucceeded(run, what, { hasResultLine = false } = {}) {
  const output = `${run.stdout || ""}\n${run.stderr || ""}`
  if (run.error) throw new Error(`${what}: claude could not run: ${run.error.message}`)
  // Quote the line that names the failure, not the head of a JSON stream.
  const authLine = output.split("\n").find((line) => AUTH_PATTERN.test(line))
  if (authLine) throw new Error(`${what}: claude is not signed in; run \`claude auth login\` and retry. (${authLine.trim().slice(0, 200)})`)
  const finishedWithResult = hasResultLine && findResult(run.stdout || "") !== null
  if (run.status !== 0 && !finishedWithResult) throw new Error(`${what}: claude exited with ${run.status}. Output: ${output.trim().slice(0, 200)}`)
}

// Return the parsed final result event of a stream-json transcript, or null; key order differs between CLI versions.
function findResult(stdout) {
  for (const line of stdout.split("\n").reverse()) {
    if (!line.includes('"type":"result"')) continue
    try {
      const event = JSON.parse(line)
      if (event.type === "result") return event
    } catch {
      continue
    }
  }
  return null
}

// Read cost, token, turn, and duration figures from the result event; zeros when there is none.
function readStats(stdout) {
  const result = findResult(stdout) || {}
  const usage = result.usage || {}
  const keys = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"]
  // Add one usage counter to the running total.
  const addUsage = (sum, key) => sum + (usage[key] || 0)
  const tokens = keys.reduce(addUsage, 0)
  return { costUsd: result.total_cost_usd || 0, tokens, turns: result.num_turns || 0, ms: result.duration_ms || 0, capped: result.subtype === "error_max_turns" }
}

// Run one case in a fresh fixture, with the plugin unless this is the baseline run.
function runQuery(evalCase, options, parentDir) {
  const { query } = evalCase
  const workDir = createFixture(parentDir)
  const settings = JSON.stringify({ enabledPlugins: { [INSTALLED_PLUGIN_ID]: false } })
  // Project and local sources only, so the user's own rules and settings cannot mask the skill text under test.
  const args = ["-p", query, "--settings", settings, "--setting-sources", "project,local",
    "--model", options.model, "--max-turns", String(options.maxTurns), "--output-format", "stream-json", "--verbose",
    "--allowedTools", ALLOWED_TOOLS, "--strict-mcp-config"]
  // The router prefers an installed ~/.agents/skills copy, so name this checkout or the run grades an older release.
  const skillsRoot = path.join(REPO_ROOT, "skills").split(path.sep).join("/")
  const skillSource = `Read every ASK skill file from ${skillsRoot}/ask-<name>/SKILL.md, never from ~/.agents/skills or an installed plugin.`
  if (!options.baseline) args.push("--plugin-dir", REPO_ROOT, "--append-system-prompt", skillSource)
  const run = spawnSync("claude", args, { cwd: workDir, encoding: "utf8", input: "", timeout: CASE_TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 })
  assertRunSucceeded(run, `case "${query.slice(0, 50)}"`, { hasResultLine: true })
  const stdout = run.stdout || ""
  return { transcript: renderTranscript(stdout), ...readStats(stdout) }
}

// Render one expected behavior as a numbered rubric line.
function numberedLine(text, index) {
  return `${index + 1}. ${text}`
}

// Ask the judge model which expected behaviors the transcript shows, from a private scratch directory; returns an array of booleans.
function gradeTranscript(evalCase, transcript, options, judgeDir) {
  const expected = evalCase.expected_behavior
  const rubric = expected.map(numberedLine).join("\n")
  const prompt = `Grade this agent transcript. For each numbered expected behavior answer true only if the transcript clearly shows it.\n` +
    `Reply with a JSON array of ${expected.length} booleans and nothing else.\n\nTask: ${evalCase.query}\n\nExpected:\n${rubric}\n\nTranscript:\n${transcript}`
  const run = spawnSync("claude", ["-p", prompt, "--model", options.judge, "--setting-sources", "project,local", "--max-turns", "1", "--output-format", "text"],
    { cwd: judgeDir, encoding: "utf8", input: "", timeout: JUDGE_TIMEOUT_MS })
  assertRunSucceeded(run, `judge for "${evalCase.query.slice(0, 50)}"`)
  const match = (run.stdout || "").match(/\[[^\]]*\]/)
  try {
    const verdicts = JSON.parse(match ? match[0] : "[]")
    // Count a behavior as shown only when the judge said exactly true.
    return expected.map((_, index) => verdicts[index] === true)
  } catch {
    // An unparseable judge reply grades every behavior as not shown.
    return expected.map(() => false)
  }
}

// Save one transcript and its verdicts so a miss can be inspected.
function dumpTranscript(dir, skill, evalCase, transcript, verdicts) {
  fs.mkdirSync(dir, { recursive: true })
  const slug = evalCase.query.slice(0, 40).replace(/\W+/g, "-")
  const name = `${skill}-${slug}-${Date.now()}.txt`
  fs.writeFileSync(path.join(dir, name), `${evalCase.query}\n${JSON.stringify(verdicts)}\n\n${transcript}\n`)
}

// Run and grade one case once, print its line, and return the figures for the totals.
function runCase(skill, evalCase, options, parentDir) {
  const run = runQuery(evalCase, options, parentDir)
  if (LIMIT_PATTERN.test(run.transcript)) throw new Error(`usage limit reached at "${evalCase.query.slice(0, 50)}"; scores so far are partial`)
  const verdicts = gradeTranscript(evalCase, run.transcript, options, parentDir)
  if (options.dumpDir) dumpTranscript(options.dumpDir, skill, evalCase, run.transcript, verdicts)
  const passed = verdicts.filter(Boolean).length // count the behaviors the judge confirmed
  const status = passed === verdicts.length ? "OK  " : "MISS"
  const figures = `$${run.costUsd.toFixed(3)} ${Math.round(run.tokens / 1000)}k ${run.turns}t ${Math.round(run.ms / 1000)}s${run.capped ? " capped" : ""}`
  console.log(`${status} ${skill.padEnd(16)} ${passed}/${verdicts.length} ${figures.padEnd(28)} ${evalCase.query.slice(0, 60)}`)
  return { passed, total: verdicts.length, costUsd: run.costUsd, tokens: run.tokens, capped: run.capped ? 1 : 0 }
}

// Run every selected case once and sum the figures.
function runOnce(evals, options, parentDir) {
  const sum = { passed: 0, total: 0, costUsd: 0, tokens: 0, capped: 0 }
  for (const { skill, cases } of evals) {
    for (const evalCase of cases) {
      if (!evalCase.query.includes(options.caseText)) continue
      const figures = runCase(skill, evalCase, options, parentDir)
      for (const key of Object.keys(sum)) sum[key] += figures[key]
    }
  }
  return sum
}

// Run the selection --repeat times and print each total plus the score spread.
function main() {
  const options = parseOptions(process.argv.slice(2))
  const probe = spawnSync("claude", ["--version"], { encoding: "utf8" })
  if (probe.error || probe.status !== 0) throw new Error("claude CLI is required for the behavior eval")
  const evals = loadEvals(options.skill)
  if (evals.length === 0) throw new Error(`no evals found for: ${options.skill}`)

  // On Windows the temp directory sits inside the user profile, whose rules would load as project rules.
  const fixtureBase = process.platform === "win32" && process.env.PUBLIC ? process.env.PUBLIC : os.tmpdir()
  const parentDir = fs.mkdtempSync(path.join(fixtureBase, "ask-behavior-eval-"))
  const scores = []
  try {
    for (let run = 1; run <= options.repeat; run += 1) {
      const sum = runOnce(evals, options, parentDir)
      scores.push(sum.passed)
      console.log(`\nrun ${run}: score ${sum.passed}/${sum.total}, cost $${sum.costUsd.toFixed(2)}, tokens ${Math.round(sum.tokens / 1000)}k, capped ${sum.capped}`)
    }
  } finally {
    fs.rmSync(parentDir, { recursive: true, force: true })
  }
  const source = options.baseline ? "baseline" : "with skills"
  console.log(`score min ${Math.min(...scores)} max ${Math.max(...scores)} (model ${options.model}, judge ${options.judge}, ${source})`)
}

// Report a stopped run as one clear line and a non-zero exit instead of a stack trace.
if (require.main === module) {
  try {
    main()
  } catch (failure) {
    console.error(`behavior eval stopped: ${failure.message}`)
    process.exit(1)
  }
}
