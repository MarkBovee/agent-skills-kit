#!/usr/bin/env node
// Install the Copilot export in its native user home without changing canonical skills or editor settings.
const fs = require("node:fs/promises")
const path = require("node:path")

const REPO_ROOT = path.resolve(__dirname, "..")
const SKILLS_SOURCE = path.join(REPO_ROOT, "com.github.copilot", "skills")
const MANIFEST = ".ask-managed-skills.txt"

// Inspect an optional entry without following a skill or root symlink.
async function optionalEntry(entryPath) {
  try {
    return await fs.lstat(entryPath)
  } catch (error) {
    if (error.code === "ENOENT") return null
    throw error
  }
}

// Read ownership only from a valid manifest, never interpret arbitrary paths as managed skill names.
async function managedSkills(skillsRoot) {
  const manifestPath = path.join(skillsRoot, MANIFEST)
  if (!await optionalEntry(manifestPath)) return new Set()
  const names = (await fs.readFile(manifestPath, "utf8")).split(/\r?\n/).filter(Boolean)
  for (const name of names) {
    if (!/^ask-[a-z0-9-]+$/.test(name)) throw new Error(`Invalid managed Copilot skill name in ${manifestPath}: ${name}`)
  }
  return new Set(names)
}

// Synchronize the native personal catalog and its always-applicable, absolute-path instruction index.
async function installCopilot() {
  const [copilotDirectory, sharedSkillsDirectory] = process.argv.slice(2)
  if (!copilotDirectory || !sharedSkillsDirectory || process.argv.length !== 4) {
    throw new Error("Usage: node scripts/install-copilot.js COPILOT_DIR SHARED_SKILLS_DIR")
  }
  const skillsRoot = path.resolve(copilotDirectory, "skills")
  const sharedRoot = path.resolve(sharedSkillsDirectory)
  if (path.relative(skillsRoot, sharedRoot) === "") throw new Error("Copilot and canonical skills must use separate directories.")
  const rootEntry = await optionalEntry(skillsRoot)
  const sharedEntry = await optionalEntry(sharedRoot)
  const sameRoot = rootEntry && sharedEntry && path.relative(await fs.realpath(skillsRoot), await fs.realpath(sharedRoot)) === ""
  if (rootEntry?.isSymbolicLink() && !sameRoot) {
    throw new Error(`Copilot skills root links outside the configured shared root; migrate it manually: ${skillsRoot}`)
  }
  if (rootEntry && !rootEntry.isSymbolicLink() && sameRoot) {
    throw new Error("Copilot and canonical skills must use separate directories, including filesystem aliases.")
  }
  const previousNames = await managedSkills(skillsRoot)
  // Only exported skill directories belong in the native catalog.
  const skillNames = (await fs.readdir(SKILLS_SOURCE, { withFileTypes: true }))
    // Keep the generated skill directories in deterministic order.
    .filter((entry) => entry.isDirectory())
    // Extract the same directory names used by SKILL.md frontmatter.
    .map((entry) => entry.name).sort()
  const instructions = await fs.readFile(path.join(REPO_ROOT, ".github", "copilot-instructions.md"), "utf8")
  for (const name of skillNames) {
    if (!previousNames.has(name) && await optionalEntry(path.join(skillsRoot, name))) {
      throw new Error(`Refusing to overwrite an unowned Copilot skill: ${path.join(skillsRoot, name)}. Move it before reinstalling ASK.`)
    }
  }

  if (rootEntry?.isSymbolicLink()) {
    // Keep user skills previously exposed through the legacy shared-root link.
    const sharedEntries = await fs.readdir(sharedRoot)
    await fs.unlink(skillsRoot)
    await fs.mkdir(skillsRoot)
    for (const name of sharedEntries) {
      if (name === MANIFEST || previousNames.has(name)) continue
      await fs.cp(path.join(sharedRoot, name), path.join(skillsRoot, name), { recursive: true, force: false, errorOnExist: true })
    }
  }
  await fs.mkdir(skillsRoot, { recursive: true })
  for (const name of previousNames) {
    await fs.rm(path.join(skillsRoot, name), { recursive: true, force: true })
  }
  for (const name of skillNames) {
    await fs.cp(path.join(SKILLS_SOURCE, name), path.join(skillsRoot, name), { recursive: true, force: false, errorOnExist: true })
  }
  await fs.writeFile(path.join(skillsRoot, MANIFEST), `${skillNames.join("\n")}\n`)
  // Forward-slash absolute paths work in skill references on all supported hosts.
  const portableRoot = skillsRoot.replace(/\\/g, "/")
  // Name every installed file so manual workflow routing never depends on the current project.
  const index = skillNames.map((name) => `- ${name}: \`${portableRoot}/${name}/SKILL.md\``).join("\n")
  const instructionsRoot = path.resolve(copilotDirectory, "instructions")
  await fs.mkdir(instructionsRoot, { recursive: true })
  await fs.writeFile(path.join(instructionsRoot, "agent-skills-kit.instructions.md"),
    `---\napplyTo: "**"\n---\n${instructions.trim()}\n\n## Installed skill files\n\nRead the matching file below, regardless of the current workspace. Resolve bundled resources relative to that skill's directory, not the workspace.\n\n${index}\n`)
  console.log(`Installed ${skillNames.length} Copilot skills to ${skillsRoot}`)
}

installCopilot()
  // Surface filesystem and ownership errors to both installer entrypoints.
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
