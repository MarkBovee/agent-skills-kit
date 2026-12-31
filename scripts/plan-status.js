#!/usr/bin/env node
// Plan status overview: parses the status format of plan files (plans/*.md, or the globs in .ask.json): frontmatter, checkboxes, gate ledger,
// shared by the /status command, the SessionStart hook, and the compaction ledger.

const fs = require("node:fs")
const path = require("node:path")
const { spawnSync } = require("node:child_process")

const GATE_COLUMNS = ["gate", "result", "by", "diff"]
const MAX_ITEM_LENGTH = 100
const MAX_MISSING_REFS = 10
const MAX_ISSUES = 10
const MAX_ISSUE_URL_LENGTH = 300
const MAX_LINE_ISSUES = 3

// Split optional `---` frontmatter from the body and read its flat `key: value` pairs (comments stripped).
function splitFrontmatter(text) {
  const match = String(text).replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) return { meta: {}, body: String(text).replace(/\r\n/g, "\n") }
  const meta = {}
  for (const line of match[1].split("\n")) {
    const pair = line.match(/^([A-Za-z_-]+):\s*(.*?)\s*(?:#.*)?$/)
    if (pair) meta[pair[1].toLowerCase()] = pair[2].replace(/^["']|["']$/g, "")
    // `issues: #211` is a value, not a comment, so this one field keeps its raw text for parseIssues.
    const issues = line.match(/^issues:(.*)$/i)
    if (issues) meta.issues = issues[1]
  }
  return { meta, body: match[2] }
}

// Read the linked issues of the `issues:` field as unique numbers ("211") and https URLs, at most MAX_ISSUES; invalid entries drop out alone.
function parseIssues(raw) {
  const text = ` ${raw || ""}`
  // A `#` after a space starts a comment, unless a digit follows: `#211` is a reference. A YAML-style [list] is accepted too.
  const commentStart = text.search(/\s#(?!\d)/)
  const value = (commentStart < 0 ? text : text.slice(0, commentStart)).trim().replace(/^\[|\]$/g, "")
  // Normalize each entry, then drop the invalid and repeated ones.
  const references = value.split(",").map((entry) => normalizeIssue(entry.trim().replace(/^["']|["']$/g, ""))).filter(Boolean)
  return [...new Set(references)].slice(0, MAX_ISSUES)
}

// Normalize one issue reference to its number or its https URL without fragment; "" when it is neither.
function normalizeIssue(entry) {
  const number = entry.match(/^#?([1-9]\d{0,9})$/)
  if (number) return number[1]
  const url = entry.replace(/#.*$/, "")
  // The URL is printed into the session context, so only plain URL characters pass; no `@`, which could carry credentials.
  return url.length <= MAX_ISSUE_URL_LENGTH && /^https:\/\/[\w.-]+(:\d+)?\/[\w.~:/?!$&*+;=%-]+$/.test(url) ? url : ""
}

// Name an issue for display: `issue 211` for a number, the URL itself otherwise.
function issueLabel(reference) {
  return /^\d+$/.test(reference) ? `issue ${reference}` : reference
}

// Collect the Markdown checkbox items at any depth, in document order, each tagged with the nearest `##`/`###` heading above it.
function parseCheckboxes(body) {
  const items = []
  let group = ""
  let fence = ""
  for (const line of body.split("\n")) {
    // Lines inside a ``` or ~~~ code block are examples, never headings or work items.
    const fenceMark = line.match(/^\s*(```|~~~)/)
    if (fenceMark) {
      fence = fence === "" ? fenceMark[1] : fence === fenceMark[1] ? "" : fence
      continue
    }
    if (fence !== "") continue
    const heading = line.match(/^#{2,3}\s+(.*\S)\s*$/)
    if (heading) {
      group = heading[1]
      continue
    }
    const match = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*\S)\s*$/)
    if (match) items.push({ done: match[1] !== " ", text: match[2], group })
  }
  return items
}

// Summarise the items per heading, in first-seen order, as [{ title, done, total, items }]; items above any heading share the title "".
function groupProgress(items) {
  const groups = new Map()
  for (const item of items) {
    const entry = groups.get(item.group) || { title: item.group, done: 0, total: 0, items: [] }
    entry.items.push({ text: item.text, done: item.done })
    entry.total += 1
    if (item.done) entry.done += 1
    groups.set(item.group, entry)
  }
  return [...groups.values()]
}

// Read the rows of the `## Gate ledger` table as {gate, result, by, diff}; header, separator, and blank rows are skipped.
function parseGateLedger(body) {
  const section = body.match(/^##\s+Gate ledger\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im)
  if (!section) return []
  const rows = []
  for (const line of section[1].split("\n")) {
    if (!line.trim().startsWith("|")) continue
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim())
    const isSeparator = cells.every((cell) => /^:?-+:?$/.test(cell))
    const isHeader = cells[0] && cells[0].toLowerCase() === GATE_COLUMNS[0]
    if (isSeparator || isHeader || cells.every((cell) => !cell)) continue
    rows.push(Object.fromEntries(GATE_COLUMNS.map((column, index) => [column, cells[index] || ""])))
  }
  return rows
}

// Read the plan's first `# ` heading as its title, without a leading "Plan:" label; "" when there is none.
function parseTitle(body) {
  const heading = body.match(/^#\s+(.*\S)\s*$/m)
  return heading ? heading[1].replace(/^plan:\s*/i, "") : ""
}

// Count the ticked items.
function countDone(items) {
  // Keep only ticked items.
  return items.filter((item) => item.done).length
}

// Parse one plan text into its status summary; a plan without frontmatter has status "unknown".
function parsePlan(text) {
  // Editors on Windows may save a BOM, which would hide the frontmatter fence.
  const { meta, body } = splitFrontmatter(String(text).replace(/^﻿/, ""))
  const items = parseCheckboxes(body)
  // The next item is the first one still open.
  const next = items.find((item) => !item.done)
  const doneCount = countDone(items)
  return {
    title: parseTitle(body),
    status: ["active", "done", "parked"].includes(meta.status) ? meta.status : "unknown",
    branch: meta.branch || "",
    base: meta.base || "",
    issues: parseIssues(meta.issues),
    done: doneCount,
    total: items.length,
    nextItem: next ? next.text : "",
    gates: parseGateLedger(body),
    groups: groupProgress(items),
  }
}

const CONFIG_FILE = ".ask.json"
const DEFAULT_PLAN_GLOBS = ["plans/*.md"]

// Read the plan globs from the repo-local `.ask.json` (`{"plans": ["docs/*-plan.md"]}`); fall back to plans/*.md when absent or invalid.
function readPlanGlobs(cwd) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(cwd, CONFIG_FILE), "utf8"))
    const globs = typeof config.plans === "string" ? [config.plans] : config.plans
    // Only relative, single-folder globs inside the repository are honoured; anything else is ignored.
    const valid = Array.isArray(globs) ? globs.filter((glob) => typeof glob === "string" && isSafeGlob(glob)) : []
    return valid.length > 0 ? valid : DEFAULT_PLAN_GLOBS
  } catch {
    return DEFAULT_PLAN_GLOBS
  }
}

// Accept a relative `folder/name*.md` pattern whose wildcards sit only in the file name and that never climbs out of the repository.
function isSafeGlob(glob) {
  const normalized = glob.replace(/\\/g, "/")
  if (path.isAbsolute(normalized) || /^[A-Za-z]:/.test(normalized)) return false
  const folder = path.posix.dirname(normalized)
  return !folder.split("/").includes("..") && !/[*?]/.test(folder) && normalized.endsWith(".md")
}

// Match a file name against a pattern with `*` and `?`, ignoring case. Greedy with a single backtrack point instead of a
// regular expression: the pattern comes from a repo file, and stacked wildcards would backtrack exponentially.
function matchesFileName(pattern, name) {
  const glob = pattern.toLowerCase()
  const text = name.toLowerCase()
  let globIndex = 0
  let textIndex = 0
  let starIndex = -1
  let resumeIndex = 0
  while (textIndex < text.length) {
    if (glob[globIndex] === "*") {
      starIndex = globIndex++
      resumeIndex = textIndex
    } else if (glob[globIndex] === "?" || glob[globIndex] === text[textIndex]) {
      globIndex++
      textIndex++
    } else if (starIndex >= 0) {
      // Let the last star take one more character.
      globIndex = starIndex + 1
      textIndex = ++resumeIndex
    } else {
      return false
    }
  }
  while (glob[globIndex] === "*") globIndex++
  return globIndex === glob.length
}

// List the files one glob matches as repo-relative forward-slash paths; a missing folder yields none.
function matchGlob(cwd, glob) {
  const normalized = glob.replace(/\\/g, "/")
  const folder = path.posix.dirname(normalized)
  const pattern = path.posix.basename(normalized)
  try {
    return fs.readdirSync(path.join(cwd, folder))
      // Keep the names the file-name pattern matches.
      .filter((name) => matchesFileName(pattern, name))
      // Prefix the folder so the path is repo-relative.
      .map((name) => (folder === "." ? name : `${folder}/${name}`))
  } catch {
    return []
  }
}

// Read one plan file (repo-relative path) with its modification time; null when it is not a readable file (a directory, a broken link).
// Stat and read go through one open descriptor, so the file checked is the file read (no check-then-use race).
function readPlanFile(cwd, name) {
  let fd
  try {
    fd = fs.openSync(path.join(cwd, name), "r")
    const stat = fs.fstatSync(fd)
    return stat.isFile() ? { name, mtimeMs: stat.mtimeMs, text: fs.readFileSync(fd, "utf8") } : null
  } catch {
    return null
  } finally {
    if (fd !== undefined) fs.closeSync(fd)
  }
}

// Whether a named path still exists: at the root, or as the tail of a deeper file (plans often write `modules/a.py` for `src/pkg/modules/a.py`).
function refExists(cwd, ref, listFiles) {
  if (fs.existsSync(path.join(cwd, ref))) return true
  const needle = `/${ref}`
  // A trailing slash names a folder, so it may sit anywhere in the path; a file must end it. A listed but deleted file does not count.
  return listFiles().some((file) => {
    const rooted = `/${file}`
    return (ref.endsWith("/") ? rooted.includes(needle) : rooted.endsWith(needle)) && fs.existsSync(path.join(cwd, file))
  })
}

// List the repository's tracked and untracked files on first use only; empty when cwd is not a git repository.
function repoFileLister(cwd) {
  let files
  // Run git once per overview and reuse the list for every plan.
  return () => (files ??= git(cwd, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]).split("\0").filter(Boolean))
}

// Find repo paths the plan names in backticks that exist nowhere in the repository; at most MAX_MISSING_REFS, in document order.
function missingRefs(cwd, body, listFiles) {
  const missing = []
  for (const match of body.matchAll(/`([^`\n]+)`/g)) {
    // Drop a trailing :line or :line:col, as in `src/a.js:12`.
    const ref = match[1].trim().replace(/:\d+(:\d+)?$/, "")
    if (!looksLikeRepoPath(ref) || missing.includes(ref)) continue
    if (!refExists(cwd, ref, listFiles)) missing.push(ref)
    if (missing.length >= MAX_MISSING_REFS) break
  }
  return missing
}

// Accept only relative repo paths: a directory part plus a file extension or a trailing slash (`scripts/a.js`, `hooks/`).
// Bare names (`a.js`), code (`tool.call`, `try/finally`), home, placeholders, globs, variables, and URLs never count.
function looksLikeRepoPath(ref) {
  if (/[\s~<>*$|{}()"'@]/.test(ref) || ref.startsWith("/") || ref.includes("://")) return false
  return /^[\w.][\w.\-]*(\/[\w.\-]+)*\/([\w\-][\w.\-]*\.[a-z][a-z0-9]{0,4})?$/i.test(ref)
}

// List the plans the configured globs match (default plans/*.md) with their parsed status, newest first; never reads outside the repository.
function listPlans(cwd) {
  // A file matched by two globs is listed once.
  const names = [...new Set(readPlanGlobs(cwd).flatMap((glob) => matchGlob(cwd, glob)))]
  const listFiles = repoFileLister(cwd)
  return names
    // An unreadable entry drops out alone instead of emptying the list.
    .map((name) => readPlanFile(cwd, name))
    // Keep only the files that could be read.
    .filter(Boolean)
    // Newest first.
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    // Parse each plan, keep its repo-relative path, and list the paths it names that are gone.
    .map(({ name, text }) => ({ path: name, ...parsePlan(text), missingRefs: missingRefs(cwd, splitFrontmatter(text).body, listFiles) }))
}

// Explain an empty result: where the overview looked and how to point it elsewhere.
function noPlansText(cwd) {
  return [
    `No plans found in ${readPlanGlobs(cwd).join(", ")}.`,
    `To read plans from another location, add ${CONFIG_FILE} at the repository root, for example {"plans": ["docs/*-plan.md"]}.`,
  ].join("\n")
}

// Drop terminal control characters: plan text and file names come from the repository and are printed to the user.
function stripControls(text) {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
}

// Shorten an item to one readable line: prefer its bold title, drop markdown markers, then cap the length.
function clip(text) {
  // Plan items often read "1. **Title.** Long explanation"; the title alone is what an overview needs.
  const titled = text.match(/^(\d+\.\s*)?\*\*(.+?)\*\*/)
  const plain = stripControls(titled ? `${titled[1] || ""}${titled[2]}` : text).replace(/[*`]/g, "").trim()
  return plain.length > MAX_ITEM_LENGTH ? `${plain.slice(0, MAX_ITEM_LENGTH - 3)}...` : plain
}

// Render the instruction that makes a fresh session read the linked issues; "" for a plan without any. This script never reads them itself.
function linkedIssuesHint(issues) {
  if (issues.length === 0) return ""
  const hidden = issues.length - MAX_LINE_ISSUES
  const names = issues.slice(0, MAX_LINE_ISSUES).map(issueLabel).join(", ") + (hidden > 0 ? ` +${hidden} more` : "")
  return ` (${names}: read ${issues.length === 1 ? "its" : "their"} current status before continuing)`
}

// Render the one-line session summary of an active plan.
function activePlanLine(plan) {
  const next = plan.nextItem ? `, next: ${clip(plan.nextItem)}` : ""
  return `Active plan: ${stripControls(plan.path)} — ${plan.done}/${plan.total} done${next}${linkedIssuesHint(plan.issues)}`
}

// Run git in cwd and return trimmed stdout, or "" when git fails.
function git(cwd, args) {
  try {
    const result = spawnSync("git", args, { cwd, encoding: "utf8", timeout: 3000, maxBuffer: 32 * 1024 * 1024 })
    return result.status === 0 ? result.stdout.trim() : ""
  } catch {
    return ""
  }
}

// Describe how far HEAD moved past the plan's base commit.
function driftText(cwd, base) {
  // The base comes from a repo file, so accept only a commit-ish shape and never something git could read as an option.
  if (!/^[0-9a-f]{4,40}$/i.test(base)) return "base unknown"
  const count = git(cwd, ["rev-list", "--count", `${base}..HEAD`])
  return count === "" ? "base unknown" : `${count} commit(s) since ${base}`
}

// Render the CLI overview: active plans in detail, other plans compact, done plans on one line.
function renderOverview(cwd, plans) {
  if (plans.length === 0) return noPlansText(cwd)
  // Rank active plans before all others.
  const rank = (plan) => (plan.status === "active" ? 0 : 1)
  const lines = []
  // Stable sort keeps newest-first order inside each rank.
  const ordered = [...plans].sort((a, b) => rank(a) - rank(b))
  for (const plan of ordered) {
    const counts = `${plan.done}/${plan.total} done`
    if (plan.status === "done") {
      lines.push(`${plan.path} [done] ${counts}`)
      continue
    }
    const lastGate = plan.gates[plan.gates.length - 1]
    lines.push(`${plan.path} [${plan.status}] ${counts}`)
    if (plan.issues.length > 0) lines.push(`  issues: ${plan.issues.map(issueLabel).join(", ")}`)
    lines.push(`  next: ${plan.nextItem ? clip(plan.nextItem) : "none open"}`)
    lines.push(`  last gate: ${lastGate ? `${lastGate.gate} ${lastGate.result} (${lastGate.by || "?"}, ${lastGate.diff || "?"})` : "none recorded"}`)
    lines.push(`  drift: ${driftText(cwd, plan.base)}`)
    if (plan.missingRefs && plan.missingRefs.length > 0) lines.push(`  missing refs: ${plan.missingRefs.join(", ")}`)
  }
  return lines.join("\n")
}

// Build the machine-readable overview: every plan with its parsed status, raw next item, and drift text.
function renderJson(cwd, plans) {
  // Drift needs git in cwd, so it is computed here rather than in the pure parser.
  return JSON.stringify({ plans: plans.map((plan) => ({ ...plan, drift: driftText(cwd, plan.base) })) })
}

// Split CLI arguments into flags and the optional directory: `plan-status.js [--json] [cwd]`.
function parseArgs(argv) {
  const json = argv.includes("--json")
  // The first argument that is not a flag is the directory, wherever the flag sits.
  const cwdArg = argv.find((arg) => !arg.startsWith("--"))
  return { json, cwd: path.resolve(cwdArg || process.cwd()) }
}

// CLI entry: print the overview for the given directory (default: current), as text or with --json as JSON.
function main() {
  const { json, cwd } = parseArgs(process.argv.slice(2))
  const plans = listPlans(cwd)
  console.log(json ? renderJson(cwd, plans) : renderOverview(cwd, plans))
}

if (require.main === module) main()

module.exports = { parsePlan, listPlans, readPlanGlobs, activePlanLine, renderOverview, renderJson, parseArgs }
