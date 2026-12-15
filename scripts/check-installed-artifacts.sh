#!/usr/bin/env bash
# Verifies the installers actually deploy the repo's current user-visible
# strings. Runs scripts/install.sh against fully isolated homes (a fake dsh
# package shim on PATH makes the dsh preset path runnable even without a real
# dsh install), then asserts the installed copies of the preset.yml
# description, the router prompt header, and the widget status bar match the
# repo strings. Also seeds the stale pre-English preset description and
# asserts a refresh converges back to the managed English value — the exact
# drift this kit hit when a repo-side suite stayed green while installed
# output was still Dutch. Exits non-zero on any failure.
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"

# Expected user-visible strings, verbatim from the installers / plugin sources.
EXPECTED_PRESET_DESCRIPTION="description: Standard coding agent with the ASK decision tree in every prompt, skill/review state tracking, and optional tool gating until a skill is loaded."
STALE_PRESET_DESCRIPTION="description: Standaard codeer-agent met de ASK-beslisboom in elke prompt, skill/review-state tracking en optionele tool-gating tot een skill is geladen."

# Known-stale managed strings that must never survive in a deployed install.
# Extend this list whenever a user-visible string is replaced in the
# installers or plugin sources; both installers must still carry them as
# migration triggers (asserted below).
STALE_STRINGS=("Standaard codeer-agent")

failures=0

# Record one assertion outcome and keep going so one run reports everything.
check() {
  local label="$1" ok="$2" detail="${3:-}"
  if [ "$ok" = "true" ]; then
    echo "  ok    $label"
  else
    failures=$((failures + 1))
    echo "  FAIL  $label${detail:+ — $detail}" >&2
  fi
}

# Git Bash without Developer Mode copies instead of linking, so link assertions cannot hold there.
can_symlink() {
  local probe result=1
  probe="$(mktemp -d "${TMPDIR:-/tmp}/ask-link-probe.XXXXXX")"
  mkdir "$probe/target"
  ln -s "$probe/target" "$probe/link" 2>/dev/null && [[ -L "$probe/link" ]] && result=0
  rm -rf "$probe"
  return "$result"
}

# Record a link assertion, or say it was skipped where the platform cannot create links.
check_link() {
  if can_symlink; then check "$1" "$2"; else echo "  skip  $1 (no symlink support)"; fi
}

# Fake npm for scenarios that never load the OpenCode plugin: a real install takes minutes on Windows.
make_npm_shim() {
  local dir="$1"
  mkdir -p "$dir"
  cat > "$dir/npm" <<'EOF'
#!/usr/bin/env sh
while [ "$#" -gt 0 ]; do
  if [ "$1" = "--prefix" ]; then prefix="$2"; fi
  shift
done
mkdir -p "$prefix/node_modules/@opencode/plugin"
printf '{"version":"2.0.3"}\n' > "$prefix/node_modules/@opencode/plugin/package.json"
printf '{}\n' > "$prefix/package-lock.json"
EOF
  chmod +x "$dir/npm"
}

# Assert `grep -qF` on a file matches the expected outcome ("present"/"absent").
assert_grep() {
  local label="$1" file="$2" needle="$3" expect="${4:-present}"
  local rc=0
  grep -qF -- "$needle" "$file" 2>/dev/null || rc=1
  if { [ "$expect" = "present" ] && [ "$rc" -eq 0 ]; } \
      || { [ "$expect" = "absent" ] && [ "$rc" -ne 0 ]; }; then
    check "$label" true
  else
    check "$label" false
  fi
}

# Assert a managed JSON entry appears exactly once after installer normalization.
assert_count() {
  local label="$1" file="$2" needle="$3" expected="$4" actual
  actual="$(grep -cF -- "$needle" "$file" 2>/dev/null || true)"
  check "$label" "$([ "$actual" -eq "$expected" ] && printf true || printf false)" "expected $expected, got $actual"
}

# Build the isolated sandbox: per-platform homes plus a fake dsh package shim
# so install_dsh_preset finds a "deployed standard preset" without real dsh.
make_sandbox() {
  SANDBOX="$(mktemp -d "${TMPDIR:-/tmp}/ask-install-check.XXXXXX")"
  mkdir -p \
    "$SANDBOX/home" \
    "$SANDBOX/dsh-pkg/bin" \
    "$SANDBOX/dsh-pkg/config/agent-presets/standard"
  printf '{}\n' > "$SANDBOX/dsh-pkg/package.json"
  printf '#!/usr/bin/env sh\nexit 0\n' > "$SANDBOX/dsh-pkg/bin/dsh"
  chmod +x "$SANDBOX/dsh-pkg/bin/dsh"
  cat > "$SANDBOX/dsh-pkg/config/agent-presets/standard/agent.cordis.yml" <<'EOF'
# Minimal standard preset so the installer's preset composition runs in tests.
EOF

  HOME_DIR="$SANDBOX/home"
  DSH_HOME="$SANDBOX/dsh"
  AGENTS_DIR="$SANDBOX/agents"
  CODEX_HOME="$SANDBOX/codex"
  COPILOT_DIR="$SANDBOX/copilot"
  OPENCODE_DIR="$SANDBOX/opencode"
  CLAUDE_DIR="$SANDBOX/claude"
}

# Run the unified installer once with fully isolated homes; returns non-zero
# when the installer itself fails (the run log is left for the caller).
run_installer() {
  local log="$1"
  env \
    HOME="$HOME_DIR" \
    DSH_HOME="$DSH_HOME" \
    AGENTS_DIR="$AGENTS_DIR" \
    CODEX_HOME="$CODEX_HOME" \
    COPILOT_DIR="$COPILOT_DIR" \
    OPENCODE_DIR="$OPENCODE_DIR" \
    CLAUDE_DIR="$CLAUDE_DIR" \
    PATH="$SANDBOX/dsh-pkg/bin:$PATH" \
    bash "$REPO_ROOT/scripts/install.sh" >"$log" 2>&1
}

# Run the PowerShell installer against the same isolated layout for parity.
run_powershell_installer() {
  local log="$1"
  pwsh -NoLogo -NoProfile -File "$REPO_ROOT/scripts/install.ps1" \
    -AgentsDir "$AGENTS_DIR" \
    -CodexHome "$CODEX_HOME" \
    -CopilotDir "$COPILOT_DIR" \
    -OpencodeDir "$OPENCODE_DIR" \
    -ClaudeDir "$CLAUDE_DIR" \
    -DshHome "$DSH_HOME" >"$log" 2>&1
}

# Check the native discovery inputs shared by both installer entrypoints.
assert_copilot_install() {
  node - "$REPO_ROOT" "$COPILOT_DIR" <<'NODE'
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const [repo, home] = process.argv.slice(2)
const { parseFrontmatter } = require(path.join(repo, "core", "router-core.js"))
const source = path.join(repo, "com.github.copilot", "skills")
const root = path.join(home, "skills")
const instructions = fs.readFileSync(path.join(home, "instructions", "agent-skills-kit.instructions.md"), "utf8")
assert.equal(parseFrontmatter(instructions).applyTo, "**")
assert(!instructions.includes("](./skills)") && !instructions.includes("../../rules/"))
for (const name of fs.readdirSync(source)) {
  const installed = fs.readFileSync(path.join(root, name, "SKILL.md"), "utf8")
  assert.equal(parseFrontmatter(installed).name, name)
  assert.notEqual(parseFrontmatter(installed)["disable-model-invocation"], true)
  assert.notEqual(parseFrontmatter(installed)["disable-model-invocation"], "true")
  assert(instructions.includes(path.resolve(root, name, "SKILL.md").replace(/\\/g, "/")))
}
assert(fs.existsSync(path.join(root, "ask-design", "scripts", "search.py")))
assert(fs.existsSync(path.join(root, "ask-design", "data", "styles.csv")))
assert(fs.existsSync(path.join(root, "ask-deep-research", "research-report-template.md")))
assert(!fs.readFileSync(path.join(root, "ask-design", "SKILL.md"), "utf8").includes(".github/skills/ask-design"))
assert(fs.readFileSync(path.join(root, "ask-session-review", "SKILL.md"), "utf8").includes("](./check-existing-issue.sh)"))
console.log("Native Copilot catalog, automatic metadata, resources and absolute-path instructions passed.")
NODE
}

# Exercise the real Copilot adapter from an empty folder without touching real user homes or other hosts.
check_copilot_scenarios() {
  local base
  base="$(mktemp -d "${TMPDIR:-/tmp}/ask-copilot-check.XXXXXX")"
  local previous_copilot_dir="${COPILOT_DIR:-}"
  COPILOT_DIR="$base/Copilot home"
  mkdir -p "$base/empty project" "$base/shared/skills" "$COPILOT_DIR/skills/user-owned"
  printf 'mine\n' > "$COPILOT_DIR/skills/user-owned/SKILL.md"
  printf 'personal guidance\n' > "$COPILOT_DIR/copilot-instructions.md"
  if (cd "$base/empty project" && node "$REPO_ROOT/scripts/install-copilot.js" "$COPILOT_DIR" "$base/shared/skills") >"$base/fresh.log" 2>&1; then
    check "Copilot fresh install from an empty folder succeeds" true
    assert_copilot_install || check "Copilot native discovery contract" false
    mkdir -p "$COPILOT_DIR/skills/ask-retired"
    printf 'ask-retired\n' >> "$COPILOT_DIR/skills/.ask-managed-skills.txt"
    printf 'stale\n' > "$COPILOT_DIR/skills/ask-develop/SKILL.md"
    printf 'stale\n' > "$COPILOT_DIR/instructions/agent-skills-kit.instructions.md"
    if node "$REPO_ROOT/scripts/install-copilot.js" "$COPILOT_DIR" "$base/shared/skills" >"$base/refresh.log" 2>&1; then
      check "Copilot managed refresh succeeds" true
      assert_copilot_install || check "Copilot refreshed discovery contract" false
    else
      check "Copilot managed refresh succeeds" false "$(tail -5 "$base/refresh.log")"
    fi
    check "Copilot refresh removes retired managed skills" "$([ ! -e "$COPILOT_DIR/skills/ask-retired" ] && printf true || printf false)"
    assert_grep "Copilot preserves unrelated user skills" "$COPILOT_DIR/skills/user-owned/SKILL.md" mine
    assert_grep "Copilot preserves personal general instructions" "$COPILOT_DIR/copilot-instructions.md" "personal guidance"
  else
    check "Copilot fresh install from an empty folder succeeds" false "$(tail -5 "$base/fresh.log")"
  fi
  mkdir -p "$base/collision/skills/ask-develop"
  printf 'mine\n' > "$base/collision/skills/ask-develop/SKILL.md"
  if node "$REPO_ROOT/scripts/install-copilot.js" "$base/collision" "$base/shared/skills" >"$base/collision.log" 2>&1; then
    check "Copilot rejects an unowned same-name skill" false
  else
    assert_grep "Copilot explains the ownership collision" "$base/collision.log" "Refusing to overwrite an unowned Copilot skill"
    assert_grep "Copilot leaves a colliding user skill intact" "$base/collision/skills/ask-develop/SKILL.md" mine
  fi
  mkdir -p "$base/legacy" "$base/shared/skills/ask-develop" "$base/shared/skills/user-owned"
  printf 'canonical\n' > "$base/shared/skills/ask-develop/SKILL.md"
  printf 'ask-develop\n' > "$base/shared/skills/.ask-managed-skills.txt"
  printf 'mine\n' > "$base/shared/skills/user-owned/SKILL.md"
  node -e "require('fs').symlinkSync(process.argv[1], process.argv[2], 'junction')" "$base/shared/skills" "$base/legacy/skills"
  if node "$REPO_ROOT/scripts/install-copilot.js" "$base/legacy" "$base/shared/skills" >"$base/legacy.log" 2>&1; then
    check "Copilot migrates a legacy shared-root link" true
    COPILOT_DIR="$base/legacy"
    assert_copilot_install || check "Copilot migrated discovery contract" false
    check "Copilot native root is no longer a shared-root link" "$([ ! -L "$COPILOT_DIR/skills" ] && printf true || printf false)"
    assert_grep "Copilot migration preserves previously exposed user skills" "$COPILOT_DIR/skills/user-owned/SKILL.md" mine
    assert_grep "Copilot migration leaves canonical metadata intact" "$base/shared/skills/ask-develop/SKILL.md" canonical
  else
    check "Copilot migrates a legacy shared-root link" false "$(tail -5 "$base/legacy.log")"
  fi
  mkdir -p "$base/foreign" "$base/foreign-target"
  node -e "require('fs').symlinkSync(process.argv[1], process.argv[2], 'junction')" "$base/foreign-target" "$base/foreign/skills"
  if node "$REPO_ROOT/scripts/install-copilot.js" "$base/foreign" "$base/shared/skills" >"$base/foreign.log" 2>&1; then
    check "Copilot rejects a foreign root link" false
  else
    assert_grep "Copilot explains a foreign root link" "$base/foreign.log" "migrate it manually"
    check "Copilot leaves a foreign root link intact" "$([ -L "$base/foreign/skills" ] && printf true || printf false)"
  fi
  printf '../escape\n' > "$base/collision/skills/.ask-managed-skills.txt"
  if node "$REPO_ROOT/scripts/install-copilot.js" "$base/collision" "$base/shared/skills" >"$base/manifest.log" 2>&1; then
    check "Copilot rejects an invalid managed manifest" false
  else
    assert_grep "Copilot explains invalid manifest entries" "$base/manifest.log" "Invalid managed Copilot skill name"
  fi
  # Ownership must be checked before either entrypoint can overwrite a linked canonical root.
  local installer root
  for installer in sh ps1; do
    root="$base/preflight-$installer"
    mkdir -p "$root/agents/skills/ask-develop" "$root/copilot"
    printf 'mine\n' > "$root/agents/skills/ask-develop/SKILL.md"
    node -e "require('fs').symlinkSync(process.argv[1], process.argv[2], 'junction')" "$root/agents/skills" "$root/copilot/skills"
    if [ "$installer" = sh ]; then
      if ASK_CLAUDE_MODE_OVERRIDE=off run_claude_installer "$root" "$root/log" ""; then
        check "Copilot $installer rejects a linked collision before shared sync" false
      fi
    elif command -v pwsh >/dev/null 2>&1; then
      if run_claude_powershell_installer "$root" "$root/log"; then
        check "Copilot $installer rejects a linked collision before shared sync" false
      fi
    else
      check "PowerShell installer is available for Copilot preflight parity" false "pwsh is required"
      continue
    fi
    assert_grep "Copilot $installer reports the original linked collision" "$root/log" "Refusing to overwrite an unowned Copilot skill"
    assert_grep "Copilot $installer preserves the original linked user skill" "$root/agents/skills/ask-develop/SKILL.md" mine
  done
  mkdir -p "$base/alias-target/skills/ask-develop"
  printf 'canonical\n' > "$base/alias-target/skills/ask-develop/SKILL.md"
  printf 'ask-develop\n' > "$base/alias-target/skills/.ask-managed-skills.txt"
  node -e "require('fs').symlinkSync(process.argv[1], process.argv[2], 'junction')" "$base/alias-target" "$base/alias-home"
  if node "$REPO_ROOT/scripts/install-copilot.js" "$base/alias-home" "$base/alias-target/skills" >"$base/alias.log" 2>&1; then
    check "Copilot rejects aliased canonical and native roots" false
  else
    assert_grep "Copilot explains aliased roots" "$base/alias.log" "must use separate directories"
    assert_grep "Copilot preserves aliased canonical skills" "$base/alias-target/skills/ask-develop/SKILL.md" canonical
  fi
  COPILOT_DIR="$previous_copilot_dir"
  rm -rf "$base"
}

# Assert every installed user-visible surface matches the repo strings.
assert_installed_strings() {
  assert_copilot_install || check "installer deploys the native Copilot discovery contract" false
  assert_grep "dsh skill uses its portable name" \
    "$DSH_HOME/skills/ask-develop/SKILL.md" 'name: "develop"' present
  assert_grep "dsh skill retains trigger metadata" \
    "$DSH_HOME/skills/ask-develop/SKILL.md" 'whenToUse:' present
  check "dsh staging is cleaned up" \
    "$([ -z "$(find "$DSH_HOME" -maxdepth 1 -name '.ask-dsh-stage-*' -print -quit)" ] && printf true || printf false)"
  assert_grep "preset.yml ships the English description" \
    "$DSH_HOME/.agent-presets/ask-kit/preset.yml" "$EXPECTED_PRESET_DESCRIPTION" present
  assert_grep "preset.yml has no stale Dutch description" \
    "$DSH_HOME/.agent-presets/ask-kit/preset.yml" "$STALE_PRESET_DESCRIPTION" absent
  assert_grep "installed router row appends the English prompt header" \
    "$DSH_HOME/.agent-presets/ask-kit/plugins/ask-kit-router.mjs" "--- Agent Skills Kit ---" present
  assert_grep "installed router row carries the decision-tree header line" \
    "$DSH_HOME/.agent-presets/ask-kit/plugins/ask-kit-router.mjs" "╌ Agent Skills Kit ╌" present
  assert_grep "vendored router-core carries the English decision-tree line" \
    "$DSH_HOME/.agent-presets/ask-kit/vendor/router-core.js" "Decision tree — read the selected workflow file" present
  assert_grep "installed widget shows the ASK status title" \
    "$DSH_HOME/client-plugins/ask-kit-panel/client.js" "Agent Skills Kit" present
  assert_grep "installed widget shows active skill hierarchy" \
    "$DSH_HOME/client-plugins/ask-kit-panel/client.js" "ACTIVE SKILL" present
  assert_grep "installed widget shows pending review hierarchy" \
    "$DSH_HOME/client-plugins/ask-kit-panel/client.js" "PENDING" present
  assert_grep "installed widget drops fabricated confidence" \
    "$DSH_HOME/client-plugins/ask-kit-panel/client.js" "CONFIDENCE" absent
  assert_grep "installed widget shows active skills hierarchy" \
    "$DSH_HOME/client-plugins/ask-kit-panel/client.js" "ACTIVE SKILLS" present
  assert_grep "installed OpenCode router package exposes a TUI entrypoint" \
    "$OPENCODE_DIR/plugins/agent-skills-router/package.json" '"./tui": "./tui.tsx"' present
  assert_grep "installed OpenCode TUI panel shows the ASK title" \
    "$OPENCODE_DIR/plugins/agent-skills-router/tui.tsx" "Agent Skills Kit" present
  assert_grep "installed OpenCode TUI panel uses V2 sidebar content" \
    "$OPENCODE_DIR/plugins/agent-skills-router/tui.tsx" 'sidebar.content' present
  assert_grep "installed OpenCode TUI panel hides pending prompt actions" \
    "$OPENCODE_DIR/plugins/agent-skills-router/tui.tsx" "props.item.action" absent
  assert_grep "installed OpenCode TUI panel includes its live V2 skill-state helper" \
    "$OPENCODE_DIR/plugins/agent-skills-router/sidebar-status.js" "completed native skill calls" present
  check "installed OpenCode SDK version matches the V2 baseline" \
    "$(node -e "const p=require(process.argv[1]); process.stdout.write(p.version==='2.0.3'?'true':'false')" "$OPENCODE_DIR/node_modules/@opencode/plugin/package.json")"
  check "installed OpenCode router has no source node_modules" \
    "$([ ! -d "$OPENCODE_DIR/plugins/agent-skills-router/node_modules" ] && printf true || printf false)"
  if node --input-type=module -e "import u from 'node:url'; import(u.pathToFileURL(process.argv[1]).href).then((m)=>{if(m.default?.id!=='agent-skills-router')process.exit(1)}).catch(()=>process.exit(1))" "$OPENCODE_DIR/plugins/agent-skills-router/server.mjs"; then
    check "installed OpenCode router imports from the target root" true
  else
    check "installed OpenCode router imports from the target root" false
  fi
  if node --input-type=module -e "import u from 'node:url'; import(u.pathToFileURL(process.argv[1]).href).then((m)=>{if(typeof m.mergeActiveSkills!=='function')process.exit(1)}).catch(()=>process.exit(1))" "$OPENCODE_DIR/plugins/agent-skills-router/sidebar-status.js"; then
    check "installed OpenCode TUI helper imports from the target root" true
  else
    check "installed OpenCode TUI helper imports from the target root" false
  fi
  if node -e "const c=require(process.argv[1]); if(!Array.isArray(c.plugins)||c.plugins.includes('./plugins/agent-skills-router')||Object.hasOwn(c,'plugin')) process.exit(1)" "$OPENCODE_DIR/opencode.json"; then
    check "installer uses OpenCode V2 plugins key" true
  else
    check "installer uses OpenCode V2 plugins key" false
  fi
  check "installer leaves local OpenCode router to automatic discovery" \
    "$([ ! -f "$OPENCODE_DIR/opencode.json" ] || ! grep -qF './plugins/agent-skills-router' "$OPENCODE_DIR/opencode.json" && printf true || printf false)"
  if node -e "const c=require(process.argv[1]), path=require('path'); const key=path.resolve(process.argv[2])+'/**'; if(c.permission?.external_directory?.[key]!=='allow') process.exit(1)" "$OPENCODE_DIR/opencode.json" "$OPENCODE_DIR"; then
    check "installer grants permission to the effective OpenCode root" true
  else
    check "installer grants permission to the effective OpenCode root" false
  fi
  check "installer writes reproducible OpenCode dependency lock" \
    "$([ -f "$OPENCODE_DIR/package-lock.json" ] && printf true || printf false)"
  assert_grep "installer writes managed OpenCode workflow guidance" \
    "$OPENCODE_DIR/AGENTS.md" "agent-skills-kit:opencode" present
  assert_grep "installed OpenCode workflow guidance uses shared source" \
    "$OPENCODE_DIR/AGENTS.md" "# ASK Workflow Mandate" present
  assert_grep "installer omits shared workflow mandate from active OpenCode instructions" \
    "$OPENCODE_DIR/opencode.json" "./rules/workflow.md" absent
  assert_grep "installer copies shared workflow mandate" \
    "$OPENCODE_DIR/rules/workflow.md" "Never declare merge, release, or tag readiness" present
  assert_grep "installer removes old OpenCode router file configuration" \
    "$OPENCODE_DIR/opencode.json" "./plugins/agent-skills-router.mjs" absent
  assert_grep "installer registers the OpenCode TUI sidebar entry" \
    "$OPENCODE_DIR/tui.json" "./plugins/agent-skills-router/tui.tsx" present
  assert_count "installer registers one OpenCode TUI sidebar entry" \
    "$OPENCODE_DIR/tui.json" "./plugins/agent-skills-router/tui.tsx" 1
  assert_grep "installer retires the legacy OpenCode sidebar config" \
    "$OPENCODE_DIR/tui.json" "./plugins/agent-skills-sidebar.tsx" absent
  assert_grep "installer removes the legacy OpenCode sidebar plugin file" \
    "$OPENCODE_DIR/plugins/agent-skills-sidebar.tsx" "agent-skills-sidebar" absent
  assert_grep "installed OpenCode core carries the English header" \
    "$OPENCODE_DIR/core/router-core.js" "╌ Agent Skills Kit ╌" present
  check "installer removes the obsolete OpenCode plugin core directory" \
    "$([ ! -e "$OPENCODE_DIR/plugins/core" ] && printf true || printf false)"
  assert_grep "shared root contains Codex-discoverable skills" \
    "$AGENTS_DIR/skills/.ask-managed-skills.txt" "ask-develop" present
  check "shared root installs renamed design skill" \
    "$([ -d "$AGENTS_DIR/skills/ask-design" ] && printf true || printf false)"
  check "shared root installs research skill" \
    "$([ -d "$AGENTS_DIR/skills/ask-research" ] && printf true || printf false)"
  check "shared root installs deep-research template" \
    "$([ -f "$AGENTS_DIR/skills/ask-deep-research/research-report-template.md" ] && printf true || printf false)"
  check "dsh installs research workflows" \
    "$([ -f "$DSH_HOME/skills/ask-research/SKILL.md" ] && [ -f "$DSH_HOME/skills/ask-deep-research/SKILL.md" ] && [ -f "$DSH_HOME/skills/ask-deep-research/research-report-template.md" ] && printf true || printf false)"
  check "shared root removes retired ui-ux skill" \
    "$([ ! -d "$AGENTS_DIR/skills/ask-ui-ux" ] && printf true || printf false)"
  check "installed OpenCode command uses design" \
    "$([ -f "$OPENCODE_DIR/commands/design.md" ] && printf true || printf false)"
  check "installed OpenCode commands include research workflows" \
    "$([ -f "$OPENCODE_DIR/commands/research.md" ] && [ -f "$OPENCODE_DIR/commands/deep-research.md" ] && printf true || printf false)"
  check "installed OpenCode command removes ui-ux" \
    "$([ ! -f "$OPENCODE_DIR/commands/ui-ux.md" ] && printf true || printf false)"
  check "installed Copilot prompt uses design" \
    "$([ -f "$COPILOT_DIR/prompts/design.prompt.md" ] && printf true || printf false)"
  check "installed Copilot prompts include research workflows" \
    "$([ -f "$COPILOT_DIR/prompts/research.prompt.md" ] && [ -f "$COPILOT_DIR/prompts/deep-research.prompt.md" ] && printf true || printf false)"
  check "installed Copilot prompt removes ui-ux" \
    "$([ ! -f "$COPILOT_DIR/prompts/ui-ux.prompt.md" ] && printf true || printf false)"
  check "installer does not create duplicate Codex skill tree" \
    "$([ ! -d "$CODEX_HOME/skills" ] && printf true || printf false)"
}

# Sweep the installed roots for known-stale managed strings.
assert_no_stale_strings() {
  local stale dir
  for stale in "${STALE_STRINGS[@]}"; do
    local found="false"
    for dir in "$DSH_HOME" "$AGENTS_DIR" "$OPENCODE_DIR" "$COPILOT_DIR"; do
      if [ -d "$dir" ] && grep -rqF -- "$stale" "$dir" 2>/dev/null; then
        found="true"
        break
      fi
    done
    if [ "$found" = "true" ]; then
      check "no stale string deployed: $stale" false
    else
      check "no stale string deployed: $stale" true
    fi
  done
}


# Run the installer in a throwaway home with an optional claude shim directory first on PATH.
run_claude_installer() {
  local root="$1" log="$2" shim_dir="$3"
  shift 3
  env \
    HOME="$root/home" \
    DSH_HOME="$root/dsh" \
    AGENTS_DIR="$root/agents" \
    CODEX_HOME="$root/codex" \
    COPILOT_DIR="$root/copilot" \
    OPENCODE_DIR="$root/opencode" \
    CLAUDE_DIR="$root/claude" \
    ASK_CLAUDE_MODE="${ASK_CLAUDE_MODE_OVERRIDE:-auto}" \
    PATH="${shim_dir:+$shim_dir:}${NPM_SHIM_DIR:+$NPM_SHIM_DIR:}$PATH" \
    bash "${INSTALLER_ROOT:-$REPO_ROOT}/scripts/install.sh" "$@" >"$log" 2>&1
}

# Run the PowerShell installer in Claude skills mode against a throwaway home, mirroring run_claude_installer.
run_claude_powershell_installer() {
  local root="$1" log="$2"
  HOME="$root/home" pwsh -NoLogo -NoProfile -File "$REPO_ROOT/scripts/install.ps1" \
    -AgentsDir "$root/agents" \
    -CodexHome "$root/codex" \
    -CopilotDir "$root/copilot" \
    -OpencodeDir "$root/opencode" \
    -ClaudeDir "$root/claude" \
    -ClaudeMode skills \
    -DshHome "$root/dsh" >"$log" 2>&1
}

# Create a fake claude CLI that logs its arguments and fails the install subcommand when asked.
make_claude_shim() {
  local dir="$1" fail_install="$2"
  mkdir -p "$dir"
  cat > "$dir/claude" <<EOF
#!/usr/bin/env sh
printf '%s\n' "\$*" >> "$dir/calls.log"
if [ "\$2 \$3" = "marketplace list" ] && [ -f "$dir/marketplace-list.txt" ]; then cat "$dir/marketplace-list.txt"; fi
if [ "$fail_install" = "yes" ] && [ "\$2" = "install" ]; then exit 1; fi
exit 0
EOF
  chmod +x "$dir/claude"
}

# Claude Code install paths in skills mode: fresh, user-owned skills, legacy link, uninstall.
check_claude_skills_scenarios() {
  local base
  base="$(mktemp -d "${TMPDIR:-/tmp}/ask-claude-check.XXXXXX")"
  local NPM_SHIM_DIR="$base/npm-shim"
  make_npm_shim "$NPM_SHIM_DIR"

  # Scenario A: fresh machine, skills mode creates the Claude dir, links skills, writes generated rules.
  local a="$base/a"; mkdir -p "$a"
  ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$a" "$a/log" "" || check "claude fresh install succeeds" false "$(tail -5 "$a/log" | tr '\n' ' ')"
  check_link "claude fresh install links ask-develop" "$([ -L "$a/claude/skills/ask-develop" ] && printf true || printf false)"
  check "claude skill root stays a real directory" "$([ -d "$a/claude/skills" ] && [ ! -L "$a/claude/skills" ] && printf true || printf false)"
  assert_grep "claude rules come from the shared workflow mandate" "$a/claude/rules/agent-skills-kit.md" "# ASK Workflow Mandate" present
  assert_grep "claude rules explain the ask- ids" "$a/claude/rules/agent-skills-kit.md" 'the id `ask-<name>`' present
  assert_grep "claude install writes the path-scoped C# standards" "$a/claude/rules/coding-standards-csharp.md" 'paths:' present
  assert_grep "claude core standards leave language sections to scoped files" "$a/claude/rules/coding-standards.md" '### .NET/C#' absent
  check "claude install writes no duplicate workflow.md" "$([ ! -e "$a/claude/rules/workflow.md" ] && printf true || printf false)"
  check "claude skills mode installs unprefixed commands" "$([ -f "$a/claude/commands/gh-inbox.md" ] && [ -f "$a/claude/commands/research.md" ] && [ ! -e "$a/claude/commands/ask-gh-inbox.md" ] && printf true || printf false)"
  assert_grep "claude command reads the shared skill file" "$a/claude/commands/gh-inbox.md" "ask-gh-inbox/SKILL.md" present

  # Scenario B: a user-owned skill in the Claude skill root must survive install and refresh.
  local b="$base/b"; mkdir -p "$b/claude/skills/my-own" "$b/claude/commands"
  printf 'mine\n' > "$b/claude/commands/my-own.md"
  printf 'mine\n' > "$b/claude/commands/research.md"
  printf 'mine\n' > "$b/claude/skills/my-own/SKILL.md"
  ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$b" "$b/log" "" || check "claude install with user skill succeeds" false
  ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$b" "$b/log2" "" || check "claude refresh with user skill succeeds" false
  check "claude install preserves a user-owned skill" "$([ -f "$b/claude/skills/my-own/SKILL.md" ] && printf true || printf false)"
  check_link "claude install still links ASK skills next to it" "$([ -L "$b/claude/skills/ask-intake" ] && printf true || printf false)"
  check "claude install preserves a user-owned command" "$([ -f "$b/claude/commands/my-own.md" ] && [ -f "$b/claude/commands/intake.md" ] && [ "$(cat "$b/claude/commands/research.md")" = mine ] && printf true || printf false)"

  # Scenario C: legacy whole-directory link to the shared root is migrated without touching the shared root.
  local c="$base/c"; mkdir -p "$c/agents/skills/other-tool-skill" "$c/claude"
  printf 'other\n' > "$c/agents/skills/other-tool-skill/SKILL.md"
  ln -s "$c/agents/skills" "$c/claude/skills"
  ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$c" "$c/log" "" || check "claude legacy-link migration succeeds" false
  check "claude legacy whole-directory link becomes a real directory" "$([ -d "$c/claude/skills" ] && [ ! -L "$c/claude/skills" ] && printf true || printf false)"
  check "claude migration keeps the shared root intact" "$([ -f "$c/agents/skills/other-tool-skill/SKILL.md" ] && printf true || printf false)"
  check_link "claude migration hides foreign shared skills from Claude" "$([ ! -e "$c/claude/skills/other-tool-skill" ] && printf true || printf false)"

  # Scenario F: uninstall removes only ASK-owned pieces.
  ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$b" "$b/log3" "" --uninstall-claude || check "claude uninstall succeeds" false
  check_link "claude uninstall removes ASK skill links" "$([ ! -e "$b/claude/skills/ask-intake" ] && printf true || printf false)"
  check "claude uninstall removes ASK commands and keeps user-owned ones" "$([ ! -e "$b/claude/commands/intake.md" ] && [ -f "$b/claude/commands/my-own.md" ] && [ -f "$b/claude/commands/research.md" ] && printf true || printf false)"
  check "claude uninstall removes generated rules" "$([ ! -e "$b/claude/rules/agent-skills-kit.md" ] && printf true || printf false)"
  check "claude uninstall removes generated coding standards" "$([ ! -e "$b/claude/rules/coding-standards.md" ] && [ ! -e "$b/claude/rules/coding-standards-csharp.md" ] && printf true || printf false)"
  check "claude uninstall keeps the user-owned skill" "$([ -f "$b/claude/skills/my-own/SKILL.md" ] && printf true || printf false)"

  rm -rf "$base"
}

# Claude plugin route: install, fallback, and release-worktree registration.
check_claude_plugin_scenarios() {
  local base
  base="$(mktemp -d "${TMPDIR:-/tmp}/ask-claude-check.XXXXXX")"
  local NPM_SHIM_DIR="$base/npm-shim"
  make_npm_shim "$NPM_SHIM_DIR"

  # Scenario D: with a claude CLI the plugin route is used and no per-skill links are created.
  local d="$base/d"; mkdir -p "$d"
  make_claude_shim "$d/shim" no
  run_claude_installer "$d" "$d/log" "$d/shim" || check "claude plugin install succeeds" false "$(tail -5 "$d/log" | tr '\n' ' ')"
  assert_grep "claude plugin route registers the marketplace" "$d/shim/calls.log" "plugin marketplace add" present
  assert_grep "claude plugin route installs the plugin" "$d/shim/calls.log" "plugin install agent-skills-kit@agent-skills-kit" present
  check "claude plugin route creates no duplicate skill links" "$([ ! -e "$d/claude/skills/ask-develop" ] && printf true || printf false)"
  check "claude plugin route copies no duplicate commands" "$([ ! -e "$d/claude/commands/gh-inbox.md" ] && printf true || printf false)"

  # Scenario E: a failing plugin install falls back to per-skill links.
  local e="$base/e"; mkdir -p "$e"
  make_claude_shim "$e/shim" yes
  run_claude_installer "$e" "$e/log" "$e/shim" || check "claude plugin fallback install succeeds" false "$(tail -5 "$e/log" | tr '\n' ' ')"
  check_link "claude plugin failure falls back to per-skill links" "$([ -L "$e/claude/skills/ask-develop" ] && printf true || printf false)"
  assert_grep "claude plugin fallback explains the restricted-permissions workaround" "$e/log" "ASK_CLAUDE_MODE=skills" present

  # Scenario G: an ephemeral release worktree is never registered as a directory marketplace, and a dangling
  # registration left by an earlier run is replaced.
  local g="$base/g"; mkdir -p "$g"
  make_claude_shim "$g/shim" no
  printf 'Configured marketplaces:\n\n  ❯ agent-skills-kit\n    Source: Directory (%s/agent-skills-kit-release-gone)\n' "$g" > "$g/shim/marketplace-list.txt"
  node -e "require('fs').symlinkSync(process.argv[1], process.argv[2], 'junction')" "$REPO_ROOT" "$g/agent-skills-kit-release-abc123"
  INSTALLER_ROOT="$g/agent-skills-kit-release-abc123" run_claude_installer "$g" "$g/log" "$g/shim" || check "claude release-worktree install succeeds" false "$(tail -5 "$g/log" | tr '\n' ' ')"
  assert_grep "claude release install registers the GitHub source" "$g/shim/calls.log" "plugin marketplace add MarkBovee/agent-skills-kit" present
  assert_grep "claude release install never registers the temporary path" "$g/shim/calls.log" "marketplace add $g" absent
  assert_grep "claude release install removes the dangling marketplace" "$g/shim/calls.log" "plugin marketplace remove agent-skills-kit" present

  rm -rf "$base"
}

# Claude marketplace registration and the bootstrap/update heal step.
check_claude_marketplace_scenarios() {
  local base
  base="$(mktemp -d "${TMPDIR:-/tmp}/ask-claude-check.XXXXXX")"
  local NPM_SHIM_DIR="$base/npm-shim"
  make_npm_shim "$NPM_SHIM_DIR"

  # Scenario H: a live user-chosen directory marketplace is left registered.
  local h="$base/h"; mkdir -p "$h/mine"
  make_claude_shim "$h/shim" no
  printf 'Configured marketplaces:\n\n  ❯ agent-skills-kit\n    Source: Directory (%s/mine)\n' "$h" > "$h/shim/marketplace-list.txt"
  run_claude_installer "$h" "$h/log" "$h/shim" || check "claude persistent checkout install succeeds" false "$(tail -5 "$h/log" | tr '\n' ' ')"
  assert_grep "claude persistent install keeps a live user marketplace" "$h/shim/calls.log" "plugin marketplace remove" absent
  assert_grep "claude persistent install does not re-point a live user marketplace" "$h/shim/calls.log" "plugin marketplace add" absent
  assert_grep "claude persistent install still installs the plugin" "$h/shim/calls.log" "plugin install agent-skills-kit@agent-skills-kit" present

  # Scenario I: with no registration the persistent checkout itself is registered, and ASK_MARKETPLACE_SOURCE wins.
  local i="$base/i"; mkdir -p "$i"
  make_claude_shim "$i/shim" no
  run_claude_installer "$i" "$i/log" "$i/shim" || check "claude fresh plugin install succeeds" false
  assert_grep "claude fresh plugin install registers the checkout" "$i/shim/calls.log" "plugin marketplace add $REPO_ROOT" present
  local j="$base/j"; mkdir -p "$j"
  make_claude_shim "$j/shim" no
  ASK_MARKETPLACE_SOURCE=example/override run_claude_installer "$j" "$j/log" "$j/shim" || check "claude override install succeeds" false
  assert_grep "claude ASK_MARKETPLACE_SOURCE overrides the source" "$j/shim/calls.log" "plugin marketplace add example/override" present

  # Scenario K: bootstrap/update heal a dangling registration even when the installer that ran predates the fix.
  local k="$base/k"; mkdir -p "$k/live"
  make_claude_shim "$k/shim" no
  printf 'Configured marketplaces:\n\n  ❯ agent-skills-kit\n    Source: Directory (%s/agent-skills-kit-release-gone)\n' "$k" > "$k/shim/marketplace-list.txt"
  PATH="$k/shim:$PATH" bash -c "set -euo pipefail; . '$REPO_ROOT/scripts/release-helpers.sh'; heal_claude_marketplace" >"$k/log" 2>&1 || check "claude marketplace heal succeeds" false
  assert_grep "claude heal re-registers the GitHub source" "$k/shim/calls.log" "plugin marketplace add MarkBovee/agent-skills-kit" present
  assert_grep "claude heal reinstalls the plugin" "$k/shim/calls.log" "plugin install agent-skills-kit@agent-skills-kit" present
  local l="$base/l"; mkdir -p "$l/live"
  make_claude_shim "$l/shim" no
  printf 'Configured marketplaces:\n\n  ❯ agent-skills-kit\n    Source: Directory (%s/live)\n' "$l" > "$l/shim/marketplace-list.txt"
  PATH="$l/shim:$PATH" bash -c "set -euo pipefail; . '$REPO_ROOT/scripts/release-helpers.sh'; heal_claude_marketplace" >"$l/log" 2>&1 || check "claude heal with live marketplace succeeds" false
  assert_grep "claude heal leaves a live user marketplace untouched" "$l/shim/calls.log" "plugin marketplace remove" absent

  # A failing claude CLI must not abort bootstrap/update under set -euo pipefail.
  local m="$base/m"; mkdir -p "$m/shim"
  printf '#!/usr/bin/env sh\nexit 1\n' > "$m/shim/claude"; chmod +x "$m/shim/claude"
  PATH="$m/shim:$PATH" bash -c "set -euo pipefail; . '$REPO_ROOT/scripts/release-helpers.sh'; heal_claude_marketplace; echo survived" >"$m/log" 2>&1 || true
  assert_grep "claude heal survives a failing claude CLI under set -e" "$m/log" "survived" present
  assert_grep "claude bootstrap.sh runs the marketplace heal after installing" "$REPO_ROOT/scripts/bootstrap.sh" "heal_claude_marketplace" present
  assert_grep "claude update.sh runs the marketplace heal after installing" "$REPO_ROOT/scripts/update.sh" "heal_claude_marketplace" present
  assert_grep "claude bootstrap.ps1 runs the marketplace heal after installing" "$REPO_ROOT/scripts/bootstrap.ps1" "Repair-ClaudeMarketplace" present
  assert_grep "claude update.ps1 runs the marketplace heal after installing" "$REPO_ROOT/scripts/update.ps1" "Repair-ClaudeMarketplace" present

  rm -rf "$base"
}

# Claude shared-link ownership across both installers.
check_claude_ownership_scenarios() {
  local base
  base="$(mktemp -d "${TMPDIR:-/tmp}/ask-claude-check.XXXXXX")"
  local NPM_SHIM_DIR="$base/npm-shim"
  make_npm_shim "$NPM_SHIM_DIR"

  # Scenario H: only links into the shared skills root are ASK-owned. A refresh removes a retired link and keeps a user link
  # in a sibling directory that merely shares the root's prefix, in both installers.
  local installer h
  local link_installers="sh ps1"
  if ! can_symlink; then
    echo "  skip  claude shared-link ownership scenarios (no symlink support)"
    link_installers=""
  fi
  for installer in $link_installers; do
    h="$base/h-$installer"; mkdir -p "$h/agents/skills-backup/live" "$h/elsewhere/live" "$h/claude"
    if [ "$installer" = sh ]; then
      ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$h" "$h/log" "" || check "claude $installer first install succeeds" false
    elif command -v pwsh >/dev/null 2>&1; then
      run_claude_powershell_installer "$h" "$h/log" || check "claude $installer first install succeeds" false "$(tail -5 "$h/log" | tr '\n' ' ')"
    else
      check "PowerShell installer is available for Claude link parity" false "pwsh is required"
      continue
    fi
    MSYS=winsymlinks:sys ln -s "$h/agents/skills-backup/live" "$h/claude/skills/ask-user-sibling"
    MSYS=winsymlinks:sys ln -s "$h/elsewhere/live" "$h/claude/skills/ask-user-elsewhere"
    ln -s "$h/agents/skills/ask-retired" "$h/claude/skills/ask-retired"
    if [ "$installer" = sh ]; then
      ASK_CLAUDE_MODE_OVERRIDE=skills run_claude_installer "$h" "$h/log2" "" || check "claude $installer refresh succeeds" false
    else
      run_claude_powershell_installer "$h" "$h/log2" || check "claude $installer refresh succeeds" false "$(tail -5 "$h/log2" | tr '\n' ' ')"
    fi
    check "claude $installer refresh removes the retired skill link" "$([ ! -L "$h/claude/skills/ask-retired" ] && printf true || printf false)"
    check "claude $installer refresh keeps a user link in a prefix-sharing sibling directory" "$([ -L "$h/claude/skills/ask-user-sibling" ] && printf true || printf false)"
    check "claude $installer refresh keeps a user link elsewhere" "$([ -L "$h/claude/skills/ask-user-elsewhere" ] && printf true || printf false)"
    check "claude $installer refresh keeps ASK skills linked" "$([ -L "$h/claude/skills/ask-develop" ] && printf true || printf false)"
  done

  rm -rf "$base"
}

# Install, PowerShell refresh, and stale-install migration in one isolated home.
check_install_refresh() {
  make_sandbox
  trap 'rm -rf "$SANDBOX"' EXIT

  echo "Installing into isolated homes (sandbox: $SANDBOX)…"

  if run_installer "$SANDBOX/install-run-1.log"; then
    check "installer succeeds in an isolated home" true
  else
    check "installer succeeds in an isolated home" false "$(tail -5 "$SANDBOX/install-run-1.log" | tr '\n' ' ')"
  fi

  assert_installed_strings
  assert_no_stale_strings

  mkdir -p "$DSH_HOME/skills/user-owned"
  printf 'user-owned\n' > "$DSH_HOME/skills/user-owned/SKILL.md"
  mkdir -p "$COPILOT_DIR/skills/user-owned"
  printf 'user-owned\n' > "$COPILOT_DIR/skills/user-owned/SKILL.md"
  if command -v pwsh >/dev/null 2>&1; then
    printf 'stale\n' > "$DSH_HOME/skills/ask-develop/SKILL.md"
    printf 'stale\n' > "$COPILOT_DIR/skills/ask-develop/SKILL.md"
    rm -f "$OPENCODE_DIR/opencode.json" "$OPENCODE_DIR/tui.json"
    if run_powershell_installer "$SANDBOX/install-powershell.log"; then
      check "PowerShell installer succeeds in an isolated home" true
    else
      check "PowerShell installer succeeds in an isolated home" false "$(tail -5 "$SANDBOX/install-powershell.log" | tr '\n' ' ')"
    fi
    assert_installed_strings
    assert_grep "PowerShell refresh preserves unrelated dsh skills" \
      "$DSH_HOME/skills/user-owned/SKILL.md" 'user-owned' present
    assert_grep "PowerShell refresh preserves unrelated Copilot skills" \
      "$COPILOT_DIR/skills/user-owned/SKILL.md" 'user-owned' present
  else
    check "PowerShell installer is available for parity validation" false "pwsh is required"
  fi

  # Migration path: seed the stale pre-English preset description exactly as
  # an existing old install would carry it, then refresh and expect the
  # managed English value to win — the drift this kit actually hit.
  local preset="$DSH_HOME/.agent-presets/ask-kit/preset.yml"
  if [ -f "$preset" ]; then
    printf 'name: Agent Skills Kit\n%s\n' "$STALE_PRESET_DESCRIPTION" > "$preset"
    printf '{\n  "plugin": [\n    "./plugins/agent-skills-router/tui.tsx",\n    "./plugins/agent-skills-router/tui.tsx"\n  ]\n}\n' > "$OPENCODE_DIR/tui.json"
    mkdir -p "$AGENTS_DIR/skills/ask-ui-ux" "$DSH_HOME/skills/ask-ui-ux"
    mkdir -p "$AGENTS_DIR/skills/ui-ux" "$DSH_HOME/skills/ui-ux"
    printf 'ask-ui-ux\n' > "$AGENTS_DIR/skills/.ask-managed-skills.txt"
    printf 'ask-ui-ux\n' > "$DSH_HOME/skills/.ask-managed-skills.txt"
    printf 'legacy\n' > "$AGENTS_DIR/skills/ask-ui-ux/SKILL.md"
    printf 'legacy\n' > "$DSH_HOME/skills/ask-ui-ux/SKILL.md"
    printf 'user-owned\n' > "$AGENTS_DIR/skills/ui-ux/SKILL.md"
    printf 'user-owned\n' > "$DSH_HOME/skills/ui-ux/SKILL.md"
    printf 'stale\n' > "$DSH_HOME/skills/ask-develop/SKILL.md"
    printf 'stale\n' > "$COPILOT_DIR/skills/ask-develop/SKILL.md"
    printf 'ui-ux.md\n' > "$OPENCODE_DIR/commands/.ask-managed-commands.txt"
    printf 'legacy\n' > "$OPENCODE_DIR/commands/ui-ux.md"
    printf 'ui-ux.prompt.md\n' > "$COPILOT_DIR/prompts/.ask-managed-prompts.txt"
    printf 'legacy\n' > "$COPILOT_DIR/prompts/ui-ux.prompt.md"
    # A retired skill leaves a dangling OpenCode link once its shared copy is removed; a user-owned dangling ask-* link must stay.
    mkdir -p "$OPENCODE_DIR/skills"
    # winsymlinks:sys lets Git Bash create links to missing targets; Linux ignores the variable.
    MSYS=winsymlinks:sys ln -s "$AGENTS_DIR/skills/ask-ui-ux" "$OPENCODE_DIR/skills/ask-ui-ux"
    MSYS=winsymlinks:sys ln -s /nonexistent/ask-user-owned "$OPENCODE_DIR/skills/ask-user-owned"
    MSYS=winsymlinks:sys ln -s "$AGENTS_DIR/skills-backup/ask-user-sibling" "$OPENCODE_DIR/skills/ask-user-sibling"
    mkdir -p "$OPENCODE_DIR/plugins/core"
    printf 'stale router core\n' > "$OPENCODE_DIR/plugins/core/router-core.js"
    printf 'user-owned plugin core\n' > "$OPENCODE_DIR/plugins/core/user-owned.js"
    printf 'user-owned config core\n' > "$OPENCODE_DIR/core/user-owned.js"
    printf '{"instructions":"./rules/workflow.md"}\n' > "$OPENCODE_DIR/opencode.json"
    printf 'user instruction\n<!-- agent-skills-kit:opencode -->\nold guidance\n' > "$OPENCODE_DIR/AGENTS.md"
    printf 'user instruction\n<!-- agent-skills-kit:dsh -->\nold guidance\n' > "$DSH_HOME/AGENTS.md"
    node -e "const fs=require('fs'), p=process.argv[1]; const f=JSON.parse(fs.readFileSync(p)); f.version='0.0.0'; fs.writeFileSync(p,JSON.stringify(f)+'\\n')" "$OPENCODE_DIR/node_modules/@opencode/plugin/package.json"
    if run_installer "$SANDBOX/install-run-2.log"; then
      check "installer refresh succeeds over a stale install" true
    else
      check "installer refresh succeeds over a stale install" false "$(tail -5 "$SANDBOX/install-run-2.log" | tr '\n' ' ')"
    fi
    assert_grep "refresh migrates stale preset description to English" \
      "$preset" "$EXPECTED_PRESET_DESCRIPTION" present
    assert_grep "refresh removes the stale Dutch description" \
      "$preset" "$STALE_PRESET_DESCRIPTION" absent
    assert_count "refresh removes duplicate OpenCode TUI sidebar entries" \
      "$OPENCODE_DIR/tui.json" "./plugins/agent-skills-router/tui.tsx" 1
    check "refresh normalizes scalar OpenCode instructions" \
      "$(node -e "const c=require(process.argv[1]); process.exit(Array.isArray(c.instructions)?0:1)" "$OPENCODE_DIR/opencode.json" && printf true || printf false)"
    assert_grep "refresh removes workflow from scalar OpenCode instructions" \
      "$OPENCODE_DIR/opencode.json" "./rules/workflow.md" absent
    check "refresh removes the obsolete OpenCode plugin core file" \
      "$([ ! -e "$OPENCODE_DIR/plugins/core/router-core.js" ] && printf true || printf false)"
    check "refresh preserves user-owned OpenCode plugin core files" \
      "$([ -f "$OPENCODE_DIR/plugins/core/user-owned.js" ] && printf true || printf false)"
    check "refresh preserves user-owned OpenCode config core files" \
      "$([ -f "$OPENCODE_DIR/core/user-owned.js" ] && printf true || printf false)"
    check "refresh removes legacy shared ui-ux skill" \
      "$([ ! -d "$AGENTS_DIR/skills/ask-ui-ux" ] && printf true || printf false)"
    check "refresh removes the dangling OpenCode link to a retired skill" \
      "$([ ! -L "$OPENCODE_DIR/skills/ask-ui-ux" ] && printf true || printf false)"
    check "refresh keeps a user-owned dangling ask-* OpenCode link" \
      "$([ -L "$OPENCODE_DIR/skills/ask-user-owned" ] && [ -L "$OPENCODE_DIR/skills/ask-user-sibling" ] && printf true || printf false)"
    check "refresh installs renamed shared design skill" \
      "$([ -d "$AGENTS_DIR/skills/ask-design" ] && printf true || printf false)"
    check "refresh removes legacy dsh ui-ux skill" \
      "$([ ! -d "$DSH_HOME/skills/ask-ui-ux" ] && printf true || printf false)"
    check "refresh preserves user-owned shared ui-ux skill" \
      "$([ -f "$AGENTS_DIR/skills/ui-ux/SKILL.md" ] && printf true || printf false)"
    check "refresh preserves user-owned dsh ui-ux skill" \
      "$([ -f "$DSH_HOME/skills/ui-ux/SKILL.md" ] && printf true || printf false)"
    assert_grep "shell refresh replaces stale dsh skill content" \
      "$DSH_HOME/skills/ask-develop/SKILL.md" 'name: "develop"' present
    assert_grep "shell refresh preserves unrelated dsh skills" \
      "$DSH_HOME/skills/user-owned/SKILL.md" 'user-owned' present
    assert_copilot_install || check "shell refresh repairs the native Copilot catalog" false
    assert_grep "shell refresh preserves unrelated Copilot skills" \
      "$COPILOT_DIR/skills/user-owned/SKILL.md" 'user-owned' present
    check "refresh removes legacy OpenCode ui-ux command" \
      "$([ ! -f "$OPENCODE_DIR/commands/ui-ux.md" ] && printf true || printf false)"
    check "refresh installs renamed OpenCode design command" \
      "$([ -f "$OPENCODE_DIR/commands/design.md" ] && printf true || printf false)"
    check "refresh removes legacy Copilot ui-ux prompt" \
      "$([ ! -f "$COPILOT_DIR/prompts/ui-ux.prompt.md" ] && printf true || printf false)"
    check "refresh installs renamed Copilot design prompt" \
      "$([ -f "$COPILOT_DIR/prompts/design.prompt.md" ] && printf true || printf false)"
    assert_grep "refresh repairs incomplete OpenCode workflow section" \
      "$OPENCODE_DIR/AGENTS.md" "Never declare merge, release, or tag readiness" present
    assert_grep "refresh repairs stale dsh workflow section" \
      "$DSH_HOME/AGENTS.md" "Never self-declare release readiness" present
  else
    check "preset.yml exists for the migration test" false "preset was not installed"
  fi

  # Both installers must still recognize the stale string as a migration
  # trigger, so future refreshes keep converging (static check; ps1 needs no
  # PowerShell runner).
  assert_grep "install.sh still migrates the stale preset description" \
    "$REPO_ROOT/scripts/install.sh" "$STALE_PRESET_DESCRIPTION" present
  assert_grep "install.ps1 still migrates the stale preset description" \
    "$REPO_ROOT/scripts/install.ps1" "$STALE_PRESET_DESCRIPTION" present

  assert_no_stale_strings
}

# Copy the working tree so a group installs without sharing the repo export lock or touching this checkout.
clone_repo() {
  local copy="$1/agent-skills-kit"
  mkdir -p "$copy"
  (cd "$REPO_ROOT" && git ls-files -z -co --exclude-standard | tar --null -T - -cf -) | tar -xf - -C "$copy"
  git init -q "$copy"  # the installer reads the git ref of its own checkout
  printf '%s\n' "$copy"
}

# Run independent scenario groups concurrently, then replay their output and count their failures.
run_groups() {
  local work group index=0
  local -a pids=()
  work="$(mktemp -d "${TMPDIR:-/tmp}/ask-groups.XXXXXX")"
  for group in "$@"; do
    mkdir -p "$work/$group"
    ( REPO_ROOT="$(clone_repo "$work/$group")"; "$group" ) >"$work/$group.log" 2>&1 &
    pids+=("$!")
  done
  for group in "$@"; do
    local crashed=0
    wait "${pids[$index]}" || crashed=1
    cat "$work/$group.log"
    failures=$((failures + $(grep -c '^  FAIL' "$work/$group.log" || true) + crashed))
    index=$((index + 1))
  done
  rm -rf "$work"
}

main() {
  command -v node >/dev/null 2>&1 || {
    echo "node is required to run the installer check." >&2
    exit 1
  }

  # A UTF-8 BOM keeps Windows PowerShell 5.1 from decoding Unicode installer
  # characters as the local ANSI code page.
  local install_ps1_header
  install_ps1_header="$(od -An -tx1 -N3 "$REPO_ROOT/scripts/install.ps1" | tr -d '[:space:]')"
  check "install.ps1 uses a UTF-8 BOM" "$([ "$install_ps1_header" = "efbbbf" ] && printf true || printf false)"

  if command -v pwsh >/dev/null 2>&1; then
    ASK_INSTALL_PS1="$REPO_ROOT/scripts/install.ps1" pwsh -NoLogo -NoProfile -Command '$text = [System.IO.File]::ReadAllText($env:ASK_INSTALL_PS1); $errors = $null; [System.Management.Automation.Language.Parser]::ParseInput($text, [ref]$null, [ref]$errors) | Out-Null; if ($errors.Count -gt 0) { exit 1 }' \
      >/dev/null 2>&1 \
      && check "install.ps1 parses in PowerShell" true \
      || check "install.ps1 parses in PowerShell" false
  else
    echo "  skip  install.ps1 PowerShell parse (pwsh unavailable)"
  fi

  if [ "${ASK_CHECK_ONLY_COPILOT:-0}" = "1" ]; then
    check_copilot_scenarios
    [ "$failures" -eq 0 ] || { echo "$failures check(s) failed." >&2; exit 1; }
    echo "Copilot installer scenarios passed."
    exit 0
  fi

  if [ "${ASK_CHECK_ONLY_CLAUDE:-0}" = "1" ]; then
    run_groups check_claude_skills_scenarios check_claude_plugin_scenarios check_claude_marketplace_scenarios check_claude_ownership_scenarios
    [ "$failures" -eq 0 ] || { echo "$failures check(s) failed." >&2; exit 1; }
    echo "Claude Code installer scenarios passed."
    exit 0
  fi

  run_groups check_install_refresh check_copilot_scenarios check_claude_skills_scenarios \
    check_claude_plugin_scenarios check_claude_marketplace_scenarios check_claude_ownership_scenarios

  echo
  if [ "$failures" -eq 0 ]; then
    echo "All installed-artifact checks passed."
  else
    echo "$failures installed-artifact check(s) failed." >&2
    exit 1
  fi
}

main "$@"
