#!/usr/bin/env node

const fs = require("node:fs/promises")
const path = require("node:path")

const { parseBooleanField, parseFrontmatter, stripFrontmatter, toBareSkillName, toSingleLine } = require("../core/router-core")

const REPO_ROOT = path.resolve(__dirname, "..")
const SOURCE_SKILLS_DIR = path.join(REPO_ROOT, "skills")
const SOURCE_COMMANDS_DIR = path.join(REPO_ROOT, "commands")
const OPENCODE_COMMANDS_DIR = path.join(REPO_ROOT, ".opencode", "commands")
const COPILOT_PROMPTS_DIR = path.join(REPO_ROOT, ".github", "prompts")
// Copilot skills live in the plugin's com.github.copilot/ extension directory. The root
// plugin.json points Copilot there with exclusive paths, so Copilot never reads the
// Claude-only canonical skills/ root (which sets disable-model-invocation for the router).
const COPILOT_PLUGIN_DIR = REPO_ROOT
const COPILOT_SKILLS_DIR = path.join(COPILOT_PLUGIN_DIR, "com.github.copilot", "skills")
const LEGACY_COPILOT_SKILLS_DIR = path.join(REPO_ROOT, ".github", "skills")
const COPILOT_INSTRUCTIONS_PATH = path.join(REPO_ROOT, ".github", "copilot-instructions.md")
const COPILOT_PLUGIN_RULE_PATH = path.join(COPILOT_PLUGIN_DIR, "com.github.copilot", "rules", "agent-skills-kit.md")
// Sentence shared by the repo Copilot instructions and the plugin rule; the plugin export swaps it out.
const COPILOT_SKILL_LOCATION_SENTENCE = "Copilot loads them from the plugin's `com.github.copilot/skills` or a personal `~/.copilot/skills` install."
const TEXT_RESOURCE_EXTENSIONS = new Set([".csv", ".js", ".json", ".md", ".py", ".sh"])

// DeepSeek Harness renders only name + description in its skill catalog and caps
// descriptions at catalogDescriptionMaxLength (default 500), so the dsh export
// embeds the triggers in the description and mirrors them into whenToUse.
const DSH_DESCRIPTION_MAX_LENGTH = 500

// Render one scalar as YAML while keeping booleans unquoted.
function yamlScalar(value) {
  if (typeof value === "boolean") {
    return value ? "true" : "false"
  }

  const text = String(value)
  return JSON.stringify(text)
}

// Build a small YAML frontmatter block from ordered key-value entries.
function renderFrontmatter(entries) {
  const lines = ["---"]

  for (const [key, value] of entries) {
    if (value === undefined || value === null || value === "") continue

    if (Array.isArray(value)) {
      if (value.length === 0) continue
      lines.push(`${key}:`)
      for (const item of value) {
        lines.push(`  - ${yamlScalar(item)}`)
      }
      continue
    }

    lines.push(`${key}: ${yamlScalar(value)}`)
  }

  lines.push("---", "")
  return lines.join("\n")
}

// Combine description and triggers into one bounded portable discovery string.
function buildPortableDescription(description, triggers, maxLength) {
  const triggerText = triggers.length > 0 ? ` Common triggers: ${triggers.join(", ")}.` : ""
  const combined = `${description}${triggerText}`.trim()
  return combined.length <= maxLength ? combined : `${combined.slice(0, maxLength - 3).trim()}...`
}

// Wrap a generated frontmatter block around a skill body.
function buildSkillDocument(frontmatterEntries, body) {
  return `${renderFrontmatter(frontmatterEntries)}${body.trimStart()}`
}

// Build the Copilot-facing skill document with the metadata Copilot cares about.
function buildCopilotSkill(skillName, description, triggers, body) {
  return buildSkillDocument([
    ["name", skillName],
    ["description", buildPortableDescription(description, triggers, 1000)],
  ], body)
}

// Build the dsh-facing skill document with the metadata DeepSeek Harness' skill
// catalog renders: name plus a trigger-augmented description (catalog cap), with
// the trigger list mirrored into whenToUse for future catalog rendering.
function buildDshSkill(skillName, description, triggers, disableModelInvocation, body) {
  return buildSkillDocument([
    ["name", skillName],
    ["description", buildPortableDescription(description, triggers, DSH_DESCRIPTION_MAX_LENGTH)],
    ["whenToUse", triggers.length > 0 ? `Common triggers: ${triggers.join(", ")}.` : undefined],
    ["disable-model-invocation", disableModelInvocation ? true : undefined],
  ], body)
}

// Normalize the source trigger list into a clean string array.
function getSkillTriggers(frontmatter) {
  if (!Array.isArray(frontmatter.triggers)) return []
  // Map each item through the local transformation.
  return frontmatter.triggers.map((entry) => String(entry).trim()).filter(Boolean)
}

// Read the description from a command file's YAML frontmatter.
function readCommandDescription(content) {
  const frontmatter = parseFrontmatter(content)
  return (frontmatter.description || "").trim()
}

// Strip `$ARGUMENTS` and positional placeholders so Copilot prompt files get
// a plain body (VS Code/Copilot appends arguments instead of substituting).
function stripCommandPlaceholders(body) {
  return body
    .replace(/\$ARGUMENTS/g, "")
    .replace(/\$\d+/g, "")
    .replace(/Apply it to:.*$/m, "")
    .trim()
}

// Build the OpenCode command document (native markdown command format).
function buildOpenCodeCommand(description, body) {
  return buildSkillDocument([["description", description]], stripFrontmatter(body))
}

// Build the Copilot/VS Code prompt-file document with Copilot-specific metadata.
function buildCopilotPrompt(skillName, description, body) {
  return buildSkillDocument([
    ["name", skillName],
    ["description", description],
  ], stripCommandPlaceholders(stripFrontmatter(body)))
}

// List canonical source command files in stable name order.
async function listCommandFiles() {
  const entries = await fs.readdir(SOURCE_COMMANDS_DIR)
  // Keep items that satisfy the local predicate.
  return entries.filter((name) => name.endsWith(".md")).sort((a, b) => a.localeCompare(b))
}

// Export the canonical commands into OpenCode (.opencode/commands) and
// Copilot/VS Code (.github/prompts) platform directories.
async function exportCommands() {
  await fs.mkdir(OPENCODE_COMMANDS_DIR, { recursive: true })
  await fs.mkdir(COPILOT_PROMPTS_DIR, { recursive: true })

  await resetDirectory(OPENCODE_COMMANDS_DIR)
  await resetDirectory(COPILOT_PROMPTS_DIR)

  const commandFiles = await listCommandFiles()

  for (const fileName of commandFiles) {
    const sourcePath = path.join(SOURCE_COMMANDS_DIR, fileName)
    // A CRLF checkout (core.autocrlf) must not leak \r into LF templates, or exports end up with mixed line endings.
    const content = (await fs.readFile(sourcePath, "utf8")).replace(/\r\n/g, "\n")
    const description = readCommandDescription(content)
    const commandName = fileName.replace(/\.md$/, "")

    await fs.writeFile(
      path.join(OPENCODE_COMMANDS_DIR, fileName),
      buildOpenCodeCommand(description, content),
      "utf8",
    )
    await fs.writeFile(
      path.join(COPILOT_PROMPTS_DIR, `${commandName}.prompt.md`),
      buildCopilotPrompt(commandName, description, content),
      "utf8",
    )
  }

  return commandFiles.length
}

// Rewrite source skill body references so copied skills still point at valid local assets.
function transformBody(body, platform, skillName) {
  let transformed = stripFrontmatter(body)

  // Keep runtime references valid after the source skills are copied into platform-specific directories.
  // dsh keeps the canonical relative form: the skill's own directory is the resource base, so
  // `./check-existing-issue.sh` resolves against it without rewriting.
  if (skillName === "ask-session-review" && platform !== "copilot") {
    transformed = transformed.replace(
      /\[check-existing-issue\.sh\]\(\.\/check-existing-issue\.sh\)/g,
      "com.github.copilot/skills/ask-session-review/check-existing-issue.sh",
    )
  }

  if (skillName === "ask-design") {
    if (platform === "copilot") {
      return transformed.replace("# ASK Design", "# ASK Design\n\nReplace `<path-to-this-skill>` in commands with the absolute directory containing this loaded `SKILL.md`, and quote the complete script path when it contains spaces. Never resolve bundled scripts from the workspace.")
    }
    const replacement = platform === "dsh"
      ? "."
      : "com.github.copilot/skills/ask-design"
    transformed = transformed.replace(/<path-to-this-skill>/g, replacement)
  }

  return transformed
}

// Copy one skill directory into a generated platform directory.
async function copyDirectory(sourceDir, targetDir) {
  await fs.mkdir(targetDir, { recursive: true })
  const entries = await fs.readdir(sourceDir, { withFileTypes: true })

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name)
    const targetPath = path.join(targetDir, entry.name)

    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, targetPath)
      continue
    }

    if (TEXT_RESOURCE_EXTENSIONS.has(path.extname(entry.name)) || entry.name === "LICENSE") {
      const content = await fs.readFile(sourcePath, "utf8")
      await fs.writeFile(targetPath, content.replace(/\r\n/g, "\n"), "utf8")
      await fs.chmod(targetPath, (await fs.stat(sourcePath)).mode)
    } else {
      await fs.copyFile(sourcePath, targetPath)
    }
  }
}

// Recreate a generated output directory from scratch so exports stay deterministic.
async function resetDirectory(targetDir) {
  await fs.rm(targetDir, { recursive: true, force: true })
  await fs.mkdir(targetDir, { recursive: true })
}

// List the canonical source skill directories in stable name order.
async function listSkillDirectories() {
  const entries = await fs.readdir(SOURCE_SKILLS_DIR, { withFileTypes: true })
  return entries
    // Keep items that satisfy the local predicate.
    .filter((entry) => entry.isDirectory())
    // Map each item through the local transformation.
    .map((entry) => entry.name)
    // Execute this callback within the surrounding workflow.
    .sort((left, right) => left.localeCompare(right))
}

// Build a compact always-on Copilot instructions file that points the agent at the skills.
function buildCopilotInstructions(skills) {
  const preview = skills
    // Map each item through the local transformation.
    .map((skill) => `- ask-${skill.name}: ${toSingleLine(skill.description, 1024)}`)
    .join("\n")

  return `# Agent Skills Kit for GitHub Copilot

ASK supplies portable workflow skills. ${COPILOT_SKILL_LOCATION_SENTENCE}

- Select the best matching ASK skill from the skill catalog before substantial work; load its \`SKILL.md\` and use \`ask-develop\` only as default. A separate router plugin is not required.
- Large, exhaustive, compatibility-sensitive, or release-sensitive work: load \`intake\`, write a plan, classify must/should/could, and complete plan-check.
- Delegate independent research, validation, review, and audit. Never self-declare release readiness; require independent evidence.
- Meaningful code change: load \`code-review\`; skip only obvious, low-risk edits. Capture reusable workflow gaps with \`write-skill\`.
- Code edits need one concise intent comment above each function unless local convention overrides.
- Keep always-on guidance compact; read reusable procedure from the router-selected skill file.

## Host-neutral discovery

1. Use the discovered skill location or the installed file index below, not a path assumed to exist in the current repository.
2. Select first, then load the most specific matching \`SKILL.md\`. Use \`ask-develop\` only without a specific match.
3. Add implied companions only: \`design\` → \`design-review\`; run \`verification\` before risk-required review or audit gates; use \`research\` for bounded facts, \`deep-research\` for autonomous multi-source work.
4. Copilot skills support automatic selection and slash commands. Resolve bundled resources relative to the loaded skill directory, never the workspace.
5. Workflow evidence markers belong in tool or subagent results; never include them in final user-facing responses.

## Coding standards

\`ask-code-review\` enforces these hard review rules:

- Intent comment above every function, method, handler, and utility.
- DRY: refactor 3+ duplications.
- Meaningful names; avoid generic \`data\`, \`result\`, \`code\`, \`updated\`.
- Named data shapes over loose payloads.
- Language rules: const over let, ===, Python type hints, shell pipefail.

Apply the current project's coding standards; the ASK review skill checks the hard rules above.

## Installed skills

${preview}
`
}

// Export the canonical skills and commands into the platform directories.
async function exportSkills(dshDestination) {
  if (dshDestination) {
    const entries = await fs.readdir(dshDestination)
    if (entries.length !== 0) throw new Error(`dsh destination must be an empty directory: ${dshDestination}`)
  } else {
    await fs.mkdir(path.dirname(COPILOT_INSTRUCTIONS_PATH), { recursive: true })
    // Drop the pre-3.1.3 .github/skills export so the repo does not carry two Copilot copies.
    await fs.rm(LEGACY_COPILOT_SKILLS_DIR, { recursive: true, force: true })
    await resetDirectory(COPILOT_SKILLS_DIR)
  }

  const skillNames = await listSkillDirectories()
  const skillSummaries = []

  for (const skillName of skillNames) {
    const sourceDir = path.join(SOURCE_SKILLS_DIR, skillName)
    const sourceSkillPath = path.join(sourceDir, "SKILL.md")
    const sourceSkillRaw = await fs.readFile(sourceSkillPath)
    // dsh's skill provider treats a NUL byte in the first 8192 bytes as binary
    // and silently drops the skill from its catalog (issue #32). Fail the
    // export instead of shipping a skill that cannot be loaded.
    if (sourceSkillRaw.subarray(0, 8192).includes(0)) {
      throw new Error(`${sourceSkillPath} contains NUL bytes and would not load in dsh — fix the source first`)
    }
    // Same CRLF normalization as commands, so a Windows checkout exports byte-identical skills.
    const sourceSkill = sourceSkillRaw.toString("utf8").replace(/\r\n/g, "\n")
    const frontmatter = parseFrontmatter(sourceSkill)
    const skillId = (frontmatter.name || skillName).trim()
    const displayName = toBareSkillName(skillId)
    const description = (frontmatter.description || "").trim()
    const triggers = getSkillTriggers(frontmatter)
    const disableModelInvocation = parseBooleanField(frontmatter["disable-model-invocation"])

    skillSummaries.push({ name: displayName, description })

    const target = path.join(dshDestination || COPILOT_SKILLS_DIR, skillName)
    await copyDirectory(sourceDir, target)
    const document = dshDestination
      ? buildDshSkill(displayName, description, triggers, disableModelInvocation, transformBody(sourceSkill, "dsh", skillName))
      : buildCopilotSkill(skillId, description, triggers, transformBody(sourceSkill, "copilot", skillName))
    await fs.writeFile(path.join(target, "SKILL.md"), document, "utf8")
  }

  if (!dshDestination) await fs.writeFile(COPILOT_INSTRUCTIONS_PATH, buildCopilotInstructions(skillSummaries), "utf8")

  return skillNames.length
}

// Bundle the native Copilot export without relying on a separate personal installation.
async function exportCopilotPlugin() {
  const instructions = await fs.readFile(COPILOT_INSTRUCTIONS_PATH, "utf8")
  const pluginInstructions = instructions
    .replace(COPILOT_SKILL_LOCATION_SENTENCE, "The plugin supplies its own skills to Copilot.")
    .replace("Use the discovered skill location or the installed file index below", "Use the discovered skill location")
    .replace("## Installed skills", "## Plugin skills")
  await fs.mkdir(path.dirname(COPILOT_PLUGIN_RULE_PATH), { recursive: true })
  await fs.writeFile(COPILOT_PLUGIN_RULE_PATH, `---\nalwaysApply: true\n---\n${pluginInstructions}`, "utf8")
}

const args = process.argv.slice(2)
const validArgs = args.length === 0 || (args.length === 2 && args[0] === "--dsh-destination" && args[1].trim() !== "")
const dshDestination = args.length === 2 ? path.resolve(args[1]) : null

// Reject ambiguous options before touching any output.
async function main() {
  if (!validArgs) throw new Error("Usage: export-platform-skills.js [--dsh-destination EMPTY_DIRECTORY]")
  const count = await exportSkills(dshDestination)
  if (dshDestination) {
    console.log(`Exported ${count} dsh skills to ${dshDestination}.`)
    return
  }
  const commandCount = await exportCommands()
  await exportCopilotPlugin()
  console.log(`Exported ${count} skills and ${commandCount} commands for GitHub Copilot and OpenCode; Codex uses the canonical shared skill root.`)
}

main()
  // Handle the local asynchronous failure.
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
