#!/usr/bin/env node

const assert = require("node:assert/strict")
const fs = require("node:fs/promises")
const path = require("node:path")

const root = path.resolve(__dirname, "..")
const pluginRoot = root
const COPILOT_SKILLS_RELATIVE = path.join("com.github.copilot", "skills")

// Report whether a path exists without throwing, so absence can be asserted.
async function exists(targetPath) {
  try {
    await fs.access(targetPath)
    return true
  } catch {
    return false
  }
}

// List the sorted names of the immediate subdirectories of a directory.
async function listSkillDirectoryNames(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true })
  const names = []
  for (const entry of entries) {
    if (entry.isDirectory()) names.push(entry.name)
  }
  return names.sort()
}

// Assert the root manifest points Copilot at its exported skills and never at the Claude-only canonical root.
function assertCopilotSkillExtension(plugin) {
  const skillsConfig = plugin.extensions?.["com.github.copilot"]?.skills
  assert.deepEqual(skillsConfig, { paths: ["skills"], exclusive: true }, "plugin.json must scope Copilot skills to com.github.copilot/skills exclusively")
}

// Assert every canonical skill has a Copilot export without a Claude-only invocation flag.
async function assertCopilotSkillExport(canonicalNames) {
  const exportedNames = await listSkillDirectoryNames(path.join(root, COPILOT_SKILLS_RELATIVE))
  assert.deepEqual(exportedNames, canonicalNames, "com.github.copilot/skills must export exactly the canonical skill set")
  for (const name of canonicalNames) {
    const skillText = await fs.readFile(path.join(root, COPILOT_SKILLS_RELATIVE, name, "SKILL.md"), "utf8")
    // disable-model-invocation hides a skill from Copilot's automatic selection, so it must stay out of the export.
    assert(!/^disable-model-invocation:/m.test(skillText), `Copilot skill ${name} must keep automatic selection enabled`)
  }
}

// Validate the unified plugin catalog, version, resources, and guidance.
async function main() {
  const version = (await fs.readFile(path.join(root, "VERSION"), "utf8")).trim()
  const plugin = JSON.parse(await fs.readFile(path.join(pluginRoot, "plugin.json"), "utf8"))
  const marketplace = JSON.parse(await fs.readFile(path.join(root, ".claude-plugin", "marketplace.json"), "utf8"))
  // Locate the catalog entry for the packaged plugin.
  assert.equal(marketplace.plugins.length, 1, "Marketplace must expose one unified plugin")
  // Match the manifest against the marketplace entry.
  const entry = marketplace.plugins.find((item) => item.name === plugin.name)
  assert.equal(plugin.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json")
  assert.equal(plugin.version, version)
  assert.equal(entry?.version, version)
  assert.equal(entry?.source, "./")
  assertCopilotSkillExtension(plugin)
  const canonicalNames = await listSkillDirectoryNames(path.join(root, "skills"))
  await assertCopilotSkillExport(canonicalNames)
  assert(!(await exists(path.join(root, ".github", "skills"))), "Legacy .github/skills export must not be tracked")
  const handoff = await fs.readFile(path.join(pluginRoot, "skills", "ask-handoff", "SKILL.md"), "utf8")
  assert(!handoff.includes("~/.agents/skills"), "Unified plugin handoffs must not require a separate personal skill installation")
  if (process.platform !== "win32") {
    const script = path.join("ask-session-review", "check-existing-issue.sh")
    const canonicalMode = (await fs.stat(path.join(root, "skills", script))).mode & 0o111
    const exportedMode = (await fs.stat(path.join(root, COPILOT_SKILLS_RELATIVE, script))).mode & 0o111
    assert.equal(exportedMode, canonicalMode, "Exported issue check must preserve executable mode")
  }
  const rule = await fs.readFile(path.join(pluginRoot, "com.github.copilot", "rules", "agent-skills-kit.md"), "utf8")
  assert.match(rule, /^---\nalwaysApply: true\n---\n/)
  assert(!rule.includes("~/.agents/skills") && !rule.includes("installed file index below"), "Plugin rule must not depend on a personal installation")
  console.log("Copilot plugin manifest, marketplace, generated skills, resources, and guidance match.")
}

// Surface mismatches as a failing CI check.
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
