#!/usr/bin/env node

const assert = require("node:assert/strict")
const fs = require("node:fs/promises")
const path = require("node:path")

const root = path.resolve(__dirname, "..")
const pluginRoot = root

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
  const handoff = await fs.readFile(path.join(pluginRoot, "skills", "ask-handoff", "SKILL.md"), "utf8")
  assert(!handoff.includes("~/.agents/skills"), "Unified plugin handoffs must not require a separate personal skill installation")
  if (process.platform !== "win32") {
    const script = path.join("ask-session-review", "check-existing-issue.sh")
    const canonicalMode = (await fs.stat(path.join(root, "skills", script))).mode & 0o111
    const exportedMode = (await fs.stat(path.join(root, ".github", "skills", script))).mode & 0o111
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
