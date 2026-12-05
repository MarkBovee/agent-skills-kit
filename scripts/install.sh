#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
. "$SCRIPT_DIR/release-helpers.sh"

AGENTS_DIR="${AGENTS_DIR:-$HOME/.agents}"
CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
COPILOT_DIR="${COPILOT_DIR:-$HOME/.copilot}"
OPENCODE_DIR="${OPENCODE_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/opencode}"
CLAUDE_DIR="${CLAUDE_DIR:-$HOME/.claude}"
DSH_HOME="${DSH_HOME:-$HOME/.dsh}"

SHARED_SKILLS_SOURCE="$REPO_ROOT/skills"
COPILOT_INSTRUCTIONS_SOURCE="$REPO_ROOT/.github/copilot-instructions.md"
OPENCODE_COMMANDS_SOURCE="$REPO_ROOT/.opencode/commands"
COPILOT_PROMPTS_SOURCE="$REPO_ROOT/.github/prompts"
OPENCODE_CORE_SOURCE="$REPO_ROOT/core"
OPENCODE_PLUGINS_SOURCE="$REPO_ROOT/plugins"
OPENCODE_RULES_SOURCE="$REPO_ROOT/rules"
CLAUDE_RULES_SOURCE="$REPO_ROOT/rules/claude"
DSH_SKILLS_SOURCE=""

SHARED_SKILLS_TARGET="$AGENTS_DIR/skills"
COPILOT_SKILLS_TARGET="$COPILOT_DIR/skills"
COPILOT_INSTRUCTIONS_TARGET="$COPILOT_DIR/instructions"
COPILOT_INSTRUCTIONS_FILE="$COPILOT_INSTRUCTIONS_TARGET/agent-skills-kit.instructions.md"
COPILOT_PROMPTS_TARGET="$COPILOT_DIR/prompts"
OPENCODE_COMMANDS_TARGET="$OPENCODE_DIR/commands"
OPENCODE_CORE_TARGET="$OPENCODE_DIR/core"
OPENCODE_SKILLS_TARGET="$OPENCODE_DIR/skills"
OPENCODE_PLUGINS_TARGET="$OPENCODE_DIR/plugins"
OPENCODE_RULES_TARGET="$OPENCODE_DIR/rules"
OPENCODE_AGENTS_FILE="$OPENCODE_DIR/AGENTS.md"
CLAUDE_SKILLS_TARGET="$CLAUDE_DIR/skills"
CLAUDE_COMMANDS_SOURCE="$REPO_ROOT/commands"
CLAUDE_COMMANDS_TARGET="$CLAUDE_DIR/commands"
CLAUDE_RULES_TARGET="$CLAUDE_DIR/rules"
CLAUDE_RULES_FILE="$CLAUDE_RULES_TARGET/agent-skills-kit.md"
CLAUDE_MODE="${ASK_CLAUDE_MODE:-auto}"
CLAUDE_PLUGIN_ID="agent-skills-kit@agent-skills-kit"
CLAUDE_RULES_MARKER="<!-- agent-skills-kit:managed -->"
DSH_SKILLS_TARGET="$DSH_HOME/skills"
DSH_AGENTS_FILE="$DSH_HOME/AGENTS.md"
DSH_METADATA_FILE="$DSH_HOME/.agent-skills-kit-dsh-install.txt"
DSH_PRESET_ID="ask-kit"
DSH_PRESET_TARGET="$DSH_HOME/.agent-presets/$DSH_PRESET_ID"
DSH_PRESET_ROW_ID="ask-kit-router"
DSH_ROUTER_SOURCE="$REPO_ROOT/plugins/agent-skills-router.dsh.mjs"
DSH_ROUTER_CORE_SOURCE="$REPO_ROOT/core/router-core.js"
DSH_PANEL_SOURCE="$REPO_ROOT/plugins/dsh-panel-widget"
DSH_CLIENT_PLUGINS_TARGET="$DSH_HOME/client-plugins"
DSH_PANEL_TARGET="$DSH_CLIENT_PLUGINS_TARGET/ask-kit-panel"
DSH_PANEL_PACKAGE="ask-kit-panel"
DSH_PATCH_ROW_ID="$DSH_PANEL_PACKAGE"
DSH_PROFILES_NODE_MODULES="$DSH_HOME/profiles/node_modules"
DSH_WEB_PATCH_FILE="$DSH_HOME/profiles/web/cordis.patch.yml"
DSH_PATCH_MARKER="# ── agent-skills-kit: ask-kit panel widget (managed) ──"
INSTALL_METADATA_FILE="$AGENTS_DIR/.agent-skills-kit-install.txt"
MANAGED_SKILLS_MANIFEST=".ask-managed-skills.txt"
MANAGED_COMMANDS_MANIFEST=".ask-managed-commands.txt"
MANAGED_PROMPTS_MANIFEST=".ask-managed-prompts.txt"
DSH_SECTION_MARKER="<!-- agent-skills-kit:dsh -->"
OPENCODE_SECTION_MARKER="<!-- agent-skills-kit:opencode -->"
CURRENT_MANAGED_SKILLS=""
CURRENT_MANAGED_COMMANDS=""
CURRENT_MANAGED_PROMPTS=""
GENERATED_ASSETS_LOCK_HELD=0

# Show compact interactive installer identity without polluting scripted output.
show_ask_banner() {
  [[ -t 1 ]] || return 0
  [[ -n "${CI:-}" ]] && return 0

  local use_color=1 use_unicode=1 reset="" accent=""
  if [[ -n "${NO_COLOR:-}" || "${TERM:-}" == "dumb" ]]; then
    use_color=0
  fi
  if [[ "${TERM:-}" == "dumb" || "${LC_ALL:-${LC_CTYPE:-${LANG:-}}}" =~ ^(C|POSIX)([.@].*)?$ ]]; then
    use_unicode=0
  fi

  if [[ "$use_unicode" -eq 1 ]]; then
    if [[ "$use_color" -eq 1 ]]; then
      reset=$'\033[0m'
      accent=$'\033[38;5;75m'
    fi
    printf '\n%s╭──────────────────────────────────────────────╮%s\n' "$accent" "$reset"
    printf '%s│  ASK · Agent Skills Kit                      │%s\n' "$accent" "$reset"
    printf '%s│  Workflow skills for coding agents           │%s\n' "$accent" "$reset"
    printf '%s╰──────────────────────────────────────────────╯%s\n\n' "$accent" "$reset"
    return 0
  fi

  printf '\nASK - Agent Skills Kit\nWorkflow skills for coding agents\n\n'
}

# Remove files from the pre-ASK installer without touching user-owned content.
remove_legacy_install_artifacts() {
  rm -f \
    "$AGENTS_DIR/.nebu-skills-install.txt" \
    "$SHARED_SKILLS_TARGET/.nebu-managed-skills.txt" \
    "$COPILOT_DIR/.nebu-skills-install.txt" \
    "$COPILOT_DIR/instructions/nebu-skills.instructions.md" \
    "$COPILOT_DIR/mcp-config.json.nebu-ctx.bak" \
    "$OPENCODE_DIR/opencode.json.nebu-ctx.bak" \
    "$OPENCODE_DIR/plugins/nebu-ctx.ts" \
    "$OPENCODE_DIR/plugins/nebu-ctx.ts.nebu-ctx.bak" \
    "$OPENCODE_DIR/plugins/nebu-skills-router.js" \
    "$OPENCODE_DIR/rules/nebu-ctx.md" \
    "$CLAUDE_DIR/hooks/nebu-ctx-redirect-native" \
    "$CLAUDE_DIR/hooks/nebu-ctx-redirect-native.nebu-ctx.bak" \
    "$CLAUDE_DIR/hooks/nebu-ctx-redirect.sh" \
    "$CLAUDE_DIR/hooks/nebu-ctx-redirect.sh.nebu-ctx.bak" \
    "$CLAUDE_DIR/hooks/nebu-ctx-rewrite-native" \
    "$CLAUDE_DIR/hooks/nebu-ctx-rewrite-native.nebu-ctx.bak" \
    "$CLAUDE_DIR/hooks/nebu-ctx-rewrite.sh" \
    "$CLAUDE_DIR/hooks/nebu-ctx-rewrite.sh.nebu-ctx.bak" \
    "$CLAUDE_DIR/rules/nebu-ctx.md" \
    "$CLAUDE_DIR/rules/nebu-skills.md"
}

# Clean up installer temp state and shared locks on every exit path.
cleanup_install() {
  if [ -n "$DSH_SKILLS_SOURCE" ]; then
    rm -rf -- "$DSH_SKILLS_SOURCE"
  fi
  if [ -n "$CURRENT_MANAGED_SKILLS" ] && [ -f "$CURRENT_MANAGED_SKILLS" ]; then
    rm -f "$CURRENT_MANAGED_SKILLS"
  fi

  if [ -n "$CURRENT_MANAGED_COMMANDS" ] && [ -f "$CURRENT_MANAGED_COMMANDS" ]; then
    rm -f "$CURRENT_MANAGED_COMMANDS"
  fi

  if [ -n "$CURRENT_MANAGED_PROMPTS" ] && [ -f "$CURRENT_MANAGED_PROMPTS" ]; then
    rm -f "$CURRENT_MANAGED_PROMPTS"
  fi

  if [ "$GENERATED_ASSETS_LOCK_HELD" -eq 1 ]; then
    release_generated_assets_lock "$REPO_ROOT"
  fi
}

trap cleanup_install EXIT

show_ask_banner

# Write the Claude rule file from the shared workflow mandate (single source: rules/workflow.md).
write_claude_rules_file() {
  {
    printf '%s\n' "$CLAUDE_RULES_MARKER"
    cat "$OPENCODE_RULES_SOURCE/workflow.md"
    printf '\n- ASK skills are native Agent Skills with the id `ask-<name>` (for example `ask-develop`); the guidance above names them without the prefix.\n'
    printf -- '- Follow the Test budget in `ask-verification`; `strict tests` restores TDD and a regression test per fix.\n'
  } > "$CLAUDE_RULES_FILE"
}

# Append managed workflow guidance without replacing user-owned OpenCode rules.
write_opencode_agents_section() {
  local section
  section="$(printf '%s\n%s\n%s\n' "$OPENCODE_SECTION_MARKER" "$(cat "$OPENCODE_RULES_SOURCE/workflow.md")" "<!-- /agent-skills-kit:opencode -->")"
  mkdir -p "$OPENCODE_DIR"
  if grep -qF "$OPENCODE_SECTION_MARKER" "$OPENCODE_AGENTS_FILE" 2>/dev/null; then
    node -e '
      const fs = require("node:fs")
      const [filePath, sectionText] = process.argv.slice(1)
      const content = fs.readFileSync(filePath, "utf8")
      const updated = content.replace(/<!-- agent-skills-kit:opencode -->[\s\S]*?(?:<!-- \/agent-skills-kit:opencode -->|$)/, sectionText)
      fs.writeFileSync(filePath, updated)
    ' "$OPENCODE_AGENTS_FILE" "$section"
    return 0
  fi
  printf '\n%s\n' "$section" >> "$OPENCODE_AGENTS_FILE"
}

# Append the always-on dsh routing guidance to $DSH_HOME/AGENTS.md exactly once.
# The section is marker-delimited and only written when the marker is absent,
# so existing user instruction content is never rewritten or clobbered.
write_dsh_agents_section() {
  local section=""
  section="$(cat <<'EOF'

<!-- agent-skills-kit:dsh -->
## Agent Skills Kit (dsh)

- Prefer the workflow skills in this kit when the user's request clearly matches one of them: load the skill via the `skill` tool using the exact name from the available-skills catalog before doing the work, then follow its instructions.
- Treat `develop` as the default execution baseline for normal software work and combine it with a more specific skill when needed.
- For large, multi-issue, exhaustive, compatibility-sensitive, or release-sensitive work, load `intake`, write a plan, and complete plan-check before execution.
- Record maximum-result scope as must/should/could; deferred evidence-backed work needs a reason and revisit trigger.
- Delegate independent research, validation, review, and audit tracks. Never self-declare release readiness; require independent evidence.
- After meaningful, subtle, or risky code changes, load `code-review` before moving on. Skip review for trivial edits where the change is obvious and low-risk.
- If review or verification exposes a reusable workflow gap, capture it with `write-skill` before ending cold.
- When editing code, add concise intent comments by default; place one short comment above each function unless the repo's local convention says otherwise.
<!-- /agent-skills-kit:dsh -->
EOF
)"

  if [ -f "$DSH_AGENTS_FILE" ] && grep -qF "$DSH_SECTION_MARKER" "$DSH_AGENTS_FILE"; then
    node -e '
      const fs = require("node:fs")
      const [filePath, sectionText] = process.argv.slice(1)
      const content = fs.readFileSync(filePath, "utf8")
      const updated = content.replace(/<!-- agent-skills-kit:dsh -->[\s\S]*?(?:<!-- \/agent-skills-kit:dsh -->|$)/, sectionText)
      fs.writeFileSync(filePath, updated)
    ' "$DSH_AGENTS_FILE" "$section"
    return 0
  fi

  mkdir -p "$DSH_HOME"

  if [ -f "$DSH_AGENTS_FILE" ] && [ -s "$DSH_AGENTS_FILE" ] && [ -n "$(tail -c 1 "$DSH_AGENTS_FILE")" ]; then
    printf '\n' >> "$DSH_AGENTS_FILE"
  fi

  printf '%s\n' "$section" >> "$DSH_AGENTS_FILE"
}

# Locate the deployed dsh package's shipped standard preset directory.
find_dsh_standard_preset() {
  local dsh_bin="" pkg_root="" candidate=""

  if command -v dsh >/dev/null 2>&1; then
    # BSD readlink has no -f; an empty result just skips the walk-up branch.
    dsh_bin="$(readlink -f "$(command -v dsh)" 2>/dev/null || true)"
    if [ -n "$dsh_bin" ]; then
      pkg_root="$(dirname "$dsh_bin")"
      while [ "$pkg_root" != "/" ]; do
        if [ -f "$pkg_root/package.json" ]; then break; fi
        pkg_root="$(dirname "$pkg_root")"
      done
      candidate="$pkg_root/config/agent-presets/standard"
      if [ -f "$candidate/agent.cordis.yml" ]; then
        printf '%s\n' "$candidate"
        return 0
      fi
    fi
  fi

  if command -v npm >/dev/null 2>&1; then
    candidate="$(npm root -g)/@deepseek-ai/dsh/config/agent-presets/standard"
    if [ -f "$candidate/agent.cordis.yml" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  fi

  return 1
}

# Install (or refresh the managed parts of) the ask-kit agent preset. The
# composition is copied once from the deployed standard preset; the kit's own
# preset metadata replaces the copied one on first install only, so user edits
# survive. Only this kit's plugin file and vendored core are rewritten on every
# install. Echoes "new", "refresh", or "skipped"; unexpected failures exit the
# installer via set -e.
install_dsh_preset() {
  local standard_dir="" state="refresh"

  if [ ! -f "$DSH_PRESET_TARGET/agent.cordis.yml" ]; then
    state="new"
    if ! standard_dir="$(find_dsh_standard_preset)"; then
      echo "Skipped dsh preset install: deployed standard preset not found." >&2
      printf 'skipped\n'
      return 0
    fi
    mkdir -p "$DSH_PRESET_TARGET"
    cp -R "$standard_dir/." "$DSH_PRESET_TARGET/"
  fi

  mkdir -p "$DSH_PRESET_TARGET/plugins" "$DSH_PRESET_TARGET/vendor"
  cp "$DSH_ROUTER_SOURCE" "$DSH_PRESET_TARGET/plugins/ask-kit-router.mjs"
  cp "$DSH_ROUTER_CORE_SOURCE" "$DSH_PRESET_TARGET/vendor/router-core.js"

  # Write the preset metadata on first install, and migrate it on refresh only
  # when the description is still the pre-English managed default, so a
  # user-edited description always survives. The Dutch string below is the
  # historical stale default, kept verbatim as the migration trigger.
  if [ "$state" = "new" ] || { [ -f "$DSH_PRESET_TARGET/preset.yml" ] \
      && grep -qxF "description: Standaard codeer-agent met de ASK-beslisboom in elke prompt, skill/review-state tracking en optionele tool-gating tot een skill is geladen." "$DSH_PRESET_TARGET/preset.yml"; }; then
    cat > "$DSH_PRESET_TARGET/preset.yml" <<'EOF'
name: Agent Skills Kit
description: Standard coding agent with the ASK decision tree in every prompt, skill/review state tracking, and optional tool gating until a skill is loaded.
EOF
  fi

  if ! grep -qF -- "- id: $DSH_PRESET_ROW_ID" "$DSH_PRESET_TARGET/agent.cordis.yml"; then
    cat >> "$DSH_PRESET_TARGET/agent.cordis.yml" <<EOF

# ── agent-skills-kit ──────────────────────────────────────────────────────

# Router row: injects the decision-tree section every model step, tracks
# per-session skill/review state, and optionally gates tools until a skill
# loads. Managed by agent-skills-kit install; set blockUntilSkillLoaded to
# true for OpenCode-parity gating.
- id: $DSH_PRESET_ROW_ID
  name: ./plugins/ask-kit-router.mjs
  config:
    blockUntilSkillLoaded: false
EOF
  fi

  printf '%s\n' "$state"
}

# Install (or refresh) the dual-face panel widget package into the dsh client
# plugin root. The copy is unconditional so reinstalls always refresh managed
# files; output is identical on every run.
# Install (or refresh) the dual-face panel widget package into the dsh client
# plugin root. The copy is unconditional so reinstalls always refresh managed
# files; output is identical on every run. Returns non-zero when the source
# package is absent so roster-row management can be skipped.
install_dsh_panel_widget() {
  if [ ! -f "$DSH_PANEL_SOURCE/package.json" ]; then
    echo "Skipped dsh panel widget: source package not found at $DSH_PANEL_SOURCE." >&2
    return 1
  fi
  mkdir -p "$DSH_PANEL_TARGET"
  for file_name in package.json index.mjs client.js README.md; do
    [ -f "$DSH_PANEL_SOURCE/$file_name" ] || continue
    cp "$DSH_PANEL_SOURCE/$file_name" "$DSH_PANEL_TARGET/$file_name"
  done
  link_dsh_panel_bundle
  printf 'Installed dsh panel widget package to %s\n' "$DSH_PANEL_TARGET"
}

# Link the installed panel package into the dsh profile's hoisted module root so
# its bare package name resolves for both the node loader (ESM import of the
# package's index.mjs) and the client-module registry (require.resolve of its
# package.json). A pre-existing unrelated file or directory is never removed.
link_dsh_panel_bundle() {
  mkdir -p "$DSH_PROFILES_NODE_MODULES"
  local link_path="$DSH_PROFILES_NODE_MODULES/$DSH_PANEL_PACKAGE"
  if [ -L "$link_path" ]; then
    [ "$(readlink "$link_path")" = "$DSH_PANEL_TARGET" ] && return 0
    rm -f "$link_path"
  elif [ -e "$link_path" ]; then
    echo "Skipped dsh panel bundle link: unrelated path exists at $link_path" >&2
    return 0
  fi
  ln -s "$DSH_PANEL_TARGET" "$link_path"
  printf 'Linked dsh panel bundle %s -> %s\n' "$DSH_PANEL_PACKAGE" "$DSH_PANEL_TARGET"
}

# Idempotently manage the ask-kit-panel roster entry in the web profile patch
# layer under marker comments. Existing user content is never rewritten: a
# row that already carries our id is left alone; an empty `[]` placeholder is
# swapped for the managed section; anything else gets the section appended.
manage_web_patch_row() {
  [ -f "$DSH_WEB_PATCH_FILE" ] || {
    echo "Skipped panel roster row: web profile patch file not found at $DSH_WEB_PATCH_FILE." >&2
    return 0
  }
  # Already managed: report the same outcome a fresh insert would, so repeated
  # installs produce identical output.
  if ! grep -qF -- "- id: $DSH_PATCH_ROW_ID" "$DSH_WEB_PATCH_FILE"; then
    local managed_block=""
    managed_block="$DSH_PATCH_MARKER
- insert:
    - id: $DSH_PATCH_ROW_ID
      name: '$DSH_PANEL_PACKAGE'"

    # Only a file whose sole entry is the empty `[]` placeholder is rewritten
    # in place (header comments kept); any other content gets the managed
    # section appended after a blank separator, never spliced mid-file.
    local entry_lines="" placeholder_lines="" tmp_file=""
    entry_lines="$(grep -c '^[[:space:]]*[^[:space:]#]' "$DSH_WEB_PATCH_FILE" || true)"
    placeholder_lines="$(grep -c '^[[:space:]]*\[\][[:space:]]*$' "$DSH_WEB_PATCH_FILE" || true)"
    tmp_file="$(mktemp)"
    if [ "$entry_lines" -eq 1 ] && [ "$placeholder_lines" -eq 1 ]; then
      { grep '^[[:space:]]*#' "$DSH_WEB_PATCH_FILE" || true; printf '%s\n' "$managed_block"; } > "$tmp_file"
      chmod --reference="$DSH_WEB_PATCH_FILE" "$tmp_file" 2>/dev/null || true
      mv "$tmp_file" "$DSH_WEB_PATCH_FILE"
    else
      rm -f "$tmp_file"
      { printf '\n'; printf '%s\n' "$managed_block"; } >> "$DSH_WEB_PATCH_FILE"
    fi
  fi
  printf 'Managed ask-kit-panel roster row in %s\n' "$DSH_WEB_PATCH_FILE"
}

# Sync the generated dsh skill variant into the user-global dsh skill root.
sync_dsh_skills() {
  local installed_count=0
  local skill_dir=""
  local skill_name=""

  mkdir -p "$DSH_SKILLS_TARGET"
  remove_legacy_skill_installs "$DSH_SKILLS_TARGET"
  remove_stale_skill_installs "$DSH_SKILLS_TARGET"
  remove_missing_managed_skills "$DSH_SKILLS_TARGET" "$DSH_SKILLS_TARGET/$MANAGED_SKILLS_MANIFEST" "$CURRENT_MANAGED_SKILLS"

  for skill_dir in "$DSH_SKILLS_SOURCE"/*; do
    [ -d "$skill_dir" ] || continue
    skill_name="$(basename "$skill_dir")"
    rm -rf "$DSH_SKILLS_TARGET/$skill_name"
    cp -R "$skill_dir" "$DSH_SKILLS_TARGET/$skill_name"
    installed_count=$((installed_count + 1))
  done

  cp "$CURRENT_MANAGED_SKILLS" "$DSH_SKILLS_TARGET/$MANAGED_SKILLS_MANIFEST"
  printf '%s\n' "$installed_count"
}

# Remove managed skills from one former install root without touching unrelated user content.
clean_old_skill_root() {
  local target_dir="$1"
  local skill_name=""

  [ -d "$target_dir" ] || return 0
  [ ! -L "$target_dir" ] || return 0

  remove_legacy_skill_installs "$target_dir"
  remove_stale_skill_installs "$target_dir"
  remove_missing_managed_skills "$target_dir" "$target_dir/$MANAGED_SKILLS_MANIFEST" "$CURRENT_MANAGED_SKILLS"

  while IFS= read -r skill_name; do
    [ -n "$skill_name" ] || continue
    rm -rf "$target_dir/$skill_name"
  done < "$CURRENT_MANAGED_SKILLS"

  rm -f "$target_dir/$MANAGED_SKILLS_MANIFEST"
  rmdir "$target_dir" >/dev/null 2>&1 || true
}

# Sync the canonical managed skills into the shared ~/.agents skill root.
sync_shared_skills() {
  local installed_count=0
  local skill_dir=""
  local skill_name=""

  mkdir -p "$SHARED_SKILLS_TARGET"
  remove_legacy_skill_installs "$SHARED_SKILLS_TARGET"
  remove_stale_skill_installs "$SHARED_SKILLS_TARGET"
  remove_missing_managed_skills "$SHARED_SKILLS_TARGET" "$SHARED_SKILLS_TARGET/$MANAGED_SKILLS_MANIFEST" "$CURRENT_MANAGED_SKILLS"

  for skill_dir in "$SHARED_SKILLS_SOURCE"/*; do
    [ -d "$skill_dir" ] || continue
    skill_name="$(basename "$skill_dir")"
    rm -rf "$SHARED_SKILLS_TARGET/$skill_name"
    cp -R "$skill_dir" "$SHARED_SKILLS_TARGET/$skill_name"
    installed_count=$((installed_count + 1))
  done

  cp "$CURRENT_MANAGED_SKILLS" "$SHARED_SKILLS_TARGET/$MANAGED_SKILLS_MANIFEST"
  printf '%s\n' "$installed_count"
}

# Replace one directory path with a symlink to the shared skill root.
ensure_directory_symlink() {
  local link_path="$1"
  local target_path="$2"

  if [ -L "$link_path" ] && [ "$(readlink "$link_path")" = "$target_path" ]; then
    return 0
  fi

  rm -rf "$link_path"
  ln -s "$target_path" "$link_path"
}

# Decide how Claude Code is wired: plugin (via the claude CLI), skills (per-skill links), or off.
resolve_claude_mode() {
  case "$CLAUDE_MODE" in
    plugin|skills|off) printf '%s\n' "$CLAUDE_MODE" ;;
    *)
      if command -v claude >/dev/null 2>&1; then printf 'plugin\n'
      elif [ -d "$CLAUDE_DIR" ]; then printf 'skills\n'
      else printf 'off\n'
      fi
      ;;
  esac
}

# Remove only ASK-owned links from the Claude skill root; real directories and foreign links stay untouched.
remove_ask_claude_skill_links() {
  local entry=""

  # Legacy installs replaced the whole directory with a link to the shared root; drop just that link.
  if [ -L "$CLAUDE_SKILLS_TARGET" ] && [ "$(readlink "$CLAUDE_SKILLS_TARGET")" = "$SHARED_SKILLS_TARGET" ]; then
    rm -f "$CLAUDE_SKILLS_TARGET"
    return 0
  fi

  [ -d "$CLAUDE_SKILLS_TARGET" ] || return 0
  for entry in "$CLAUDE_SKILLS_TARGET"/ask-*; do
    [ -L "$entry" ] || continue
    case "$(readlink "$entry")" in
      "$SHARED_SKILLS_TARGET"/*) rm -f "$entry" ;;
    esac
  done
}

# Link each managed skill into the Claude skill root without replacing anything the user owns.
link_claude_skills() {
  local skill_name=""
  mkdir -p "$CLAUDE_SKILLS_TARGET"
  while IFS= read -r skill_name; do
    [ -n "$skill_name" ] || continue
    if [ -e "$CLAUDE_SKILLS_TARGET/$skill_name" ] && [ ! -L "$CLAUDE_SKILLS_TARGET/$skill_name" ]; then
      echo "Skipped Claude skill link for $skill_name: a user-owned directory already exists." >&2
      continue
    fi
    ln -sfn "$SHARED_SKILLS_TARGET/$skill_name" "$CLAUDE_SKILLS_TARGET/$skill_name"
  done < "$CURRENT_MANAGED_SKILLS"
}

# Choose the marketplace source: ASK_MARKETPLACE_SOURCE wins, a temporary release worktree must not be registered
# (Claude Code keeps the path and the plugin fails to load once it is gone), anything else registers the checkout.
resolve_marketplace_source() {
  if [ -n "${ASK_MARKETPLACE_SOURCE:-}" ]; then
    printf '%s\n' "$ASK_MARKETPLACE_SOURCE"
    return 0
  fi
  case "$(basename -- "$REPO_ROOT")" in
    agent-skills-kit-release-*) printf '%s\n' "$ASK_MARKETPLACE_GITHUB_SOURCE" ;;
    *) printf '%s\n' "$REPO_ROOT" ;;
  esac
}

# Install the ASK plugin through the claude CLI; returns non-zero when the CLI path fails. A dangling or temporary
# directory registration is replaced; a live user-chosen one is kept and not re-added.
install_claude_plugin() {
  local registered=""
  registered="$(registered_marketplace_directory)" || registered=""
  if ! is_live_user_marketplace "$registered"; then
    [ -z "$registered" ] || claude plugin marketplace remove agent-skills-kit >/dev/null 2>&1 || true
    claude plugin marketplace add "$(resolve_marketplace_source)" >/dev/null 2>&1 || true
  fi
  claude plugin install "$CLAUDE_PLUGIN_ID" --scope user >/dev/null 2>&1
}

# Copy the unprefixed slash commands (/gh-inbox) into ~/.claude/commands for skills mode, tracked by manifest so
# retired commands disappear and user-owned commands stay. Plugin mode gets them from the plugin instead.
install_claude_commands() {
  local current_manifest="" installed_manifest="" previous_manifest="$CLAUDE_COMMANDS_TARGET/$MANAGED_COMMANDS_MANIFEST"
  local file_path="" file_name=""
  [ -d "$CLAUDE_COMMANDS_SOURCE" ] || return 0
  mkdir -p "$CLAUDE_COMMANDS_TARGET"
  current_manifest="$(mktemp)"
  installed_manifest="$(mktemp)"
  write_current_file_manifest "$CLAUDE_COMMANDS_SOURCE" "$current_manifest"
  remove_missing_managed_files "$CLAUDE_COMMANDS_TARGET" "$previous_manifest" "$current_manifest"
  while IFS= read -r file_name; do
    [ -n "$file_name" ] || continue
    file_path="$CLAUDE_COMMANDS_TARGET/$file_name"
    # A same-named file we never installed is the user's: keep it, and leave it out of the manifest so it is never removed.
    if [ -e "$file_path" ] && ! grep -Fxqs "$file_name" "$previous_manifest"; then
      echo "Skipped Claude command $file_name: a user-owned file already exists." >&2
      continue
    fi
    cp "$CLAUDE_COMMANDS_SOURCE/$file_name" "$file_path"
    printf '%s\n' "$file_name" >> "$installed_manifest"
  done < "$current_manifest"
  cp "$installed_manifest" "$previous_manifest"
  rm -f "$current_manifest" "$installed_manifest"
}

# Remove only the commands this installer copied (plugin mode and uninstall); user-owned files stay.
remove_claude_commands() {
  local empty_manifest=""
  [ -d "$CLAUDE_COMMANDS_TARGET" ] || return 0
  empty_manifest="$(mktemp)"
  remove_missing_managed_files "$CLAUDE_COMMANDS_TARGET" "$CLAUDE_COMMANDS_TARGET/$MANAGED_COMMANDS_MANIFEST" "$empty_manifest"
  rm -f "$empty_manifest" "$CLAUDE_COMMANDS_TARGET/$MANAGED_COMMANDS_MANIFEST"
  rmdir "$CLAUDE_COMMANDS_TARGET" >/dev/null 2>&1 || true
}

# Install the path-scoped coding standards: a small always-loaded core plus per-language files that Claude Code
# loads only when a matching file is read or edited (generated by scripts/export-claude-coding-standards.js).
install_claude_coding_standards() {
  local file
  for file in "$CLAUDE_RULES_SOURCE"/*.md; do
    [ -f "$file" ] || { echo "Claude coding standards not found: $CLAUDE_RULES_SOURCE" >&2; exit 1; }
    cp "$file" "$CLAUDE_RULES_TARGET/$(basename "$file")"
  done
}

# Remove the Claude rules this installer generated, leaving user-written rule files alone.
remove_claude_rules() {
  local file
  if grep -qF "$CLAUDE_RULES_MARKER" "$CLAUDE_RULES_FILE" 2>/dev/null; then
    rm -f "$CLAUDE_RULES_FILE"
  fi
  # Only files identical to the generated ones are ours; a user-edited copy stays.
  for file in "$CLAUDE_RULES_SOURCE"/*.md; do
    if cmp -s "$file" "$CLAUDE_RULES_TARGET/$(basename "$file")" 2>/dev/null; then
      rm -f "$CLAUDE_RULES_TARGET/$(basename "$file")"
    fi
  done
  # Earlier installs copied the full canonical file instead of the split set.
  if cmp -s "$OPENCODE_RULES_SOURCE/coding-standards.md" "$CLAUDE_RULES_TARGET/coding-standards.md" 2>/dev/null; then
    rm -f "$CLAUDE_RULES_TARGET/coding-standards.md"
  fi
}

# Undo the whole Claude Code integration: plugin, links, and generated rules.
uninstall_claude() {
  if command -v claude >/dev/null 2>&1; then
    claude plugin uninstall "$CLAUDE_PLUGIN_ID" >/dev/null 2>&1 || true
    claude plugin marketplace remove agent-skills-kit >/dev/null 2>&1 || true
  fi
  remove_ask_claude_skill_links
  remove_claude_commands
  remove_claude_rules
  echo "Removed ASK from Claude Code (plugin, skill links, commands, generated rules)."
}

if [ "${1:-}" = "--uninstall-claude" ]; then
  uninstall_claude
  exit 0
fi

if ! command -v node >/dev/null 2>&1; then
  echo "node is required to export Copilot assets before install." >&2
  exit 1
fi

acquire_generated_assets_lock "$REPO_ROOT"
GENERATED_ASSETS_LOCK_HELD=1

node "$SCRIPT_DIR/export-platform-skills.js"

[ -d "$SHARED_SKILLS_SOURCE" ] || {
  echo "Shared skills source directory not found: $SHARED_SKILLS_SOURCE" >&2
  exit 1
}

[ -f "$COPILOT_INSTRUCTIONS_SOURCE" ] || {
  echo "Copilot instructions source file not found: $COPILOT_INSTRUCTIONS_SOURCE" >&2
  exit 1
}

[ -d "$OPENCODE_CORE_SOURCE" ] || {
  echo "OpenCode core source directory not found: $OPENCODE_CORE_SOURCE" >&2
  exit 1
}

[ -d "$OPENCODE_PLUGINS_SOURCE" ] || {
  echo "OpenCode plugins source directory not found: $OPENCODE_PLUGINS_SOURCE" >&2
  exit 1
}

[ -f "$OPENCODE_RULES_SOURCE/coding-standards.md" ] || {
  echo "OpenCode rules source file not found: $OPENCODE_RULES_SOURCE/coding-standards.md" >&2
  exit 1
}

CURRENT_MANAGED_SKILLS="$(mktemp)"
write_current_skill_manifest "$SHARED_SKILLS_SOURCE" "$CURRENT_MANAGED_SKILLS"

remove_legacy_install_artifacts
installed_count="$(sync_shared_skills)"

clean_old_skill_root "$COPILOT_SKILLS_TARGET"
clean_old_skill_root "$OPENCODE_SKILLS_TARGET"
remove_ask_claude_skill_links
clean_old_skill_root "$CLAUDE_SKILLS_TARGET"

# Symlink managed ask skills into opencode skills dir so native Agent Skills
# discovers them globally without clobbering existing non-ask skills.
mkdir -p "$OPENCODE_SKILLS_TARGET"
for skill_dir in "$SHARED_SKILLS_TARGET"/*/; do
  [ -d "$skill_dir" ] || continue
  skill_name="$(basename "$skill_dir")"
  link_path="$OPENCODE_SKILLS_TARGET/$skill_name"
  target_path="$skill_dir"
  if [ -L "$link_path" ] && [ "$(readlink "$link_path")" = "$target_path" ]; then
    continue
  fi
  rm -rf "$link_path"
  ln -s "$target_path" "$link_path"
done
# Drop OpenCode links to skills retired from the pack: the shared sync above removed their targets, so they dangle.
# Only links that point into the shared skills root are ours; a user-owned ask-* link elsewhere stays.
for link_path in "$OPENCODE_SKILLS_TARGET"/ask-*; do
  if [ -L "$link_path" ] && [ ! -e "$link_path" ]; then
    case "$(readlink "$link_path")" in
      "$SHARED_SKILLS_TARGET"/*) rm -f "$link_path" ;;
    esac
  fi
done

mkdir -p "$COPILOT_INSTRUCTIONS_TARGET"
cp "$COPILOT_INSTRUCTIONS_SOURCE" "$COPILOT_INSTRUCTIONS_FILE"

# Install OpenCode commands (global) and Copilot/VS Code prompt files (user profile).
# Both targets are managed-by-manifest so commands retired from the pack disappear
# on reinstall instead of surviving forever as ghost slash-commands.
if [ -d "$OPENCODE_COMMANDS_SOURCE" ]; then
  mkdir -p "$OPENCODE_COMMANDS_TARGET"
  CURRENT_MANAGED_COMMANDS="$(mktemp)"
  write_current_file_manifest "$OPENCODE_COMMANDS_SOURCE" "$CURRENT_MANAGED_COMMANDS"
  remove_missing_managed_files "$OPENCODE_COMMANDS_TARGET" "$OPENCODE_COMMANDS_TARGET/$MANAGED_COMMANDS_MANIFEST" "$CURRENT_MANAGED_COMMANDS"
  cp -R "$OPENCODE_COMMANDS_SOURCE"/. "$OPENCODE_COMMANDS_TARGET/"
  cp "$CURRENT_MANAGED_COMMANDS" "$OPENCODE_COMMANDS_TARGET/$MANAGED_COMMANDS_MANIFEST"
fi
if [ -d "$COPILOT_PROMPTS_SOURCE" ]; then
  mkdir -p "$COPILOT_PROMPTS_TARGET"
  CURRENT_MANAGED_PROMPTS="$(mktemp)"
  write_current_file_manifest "$COPILOT_PROMPTS_SOURCE" "$CURRENT_MANAGED_PROMPTS"
  remove_missing_managed_files "$COPILOT_PROMPTS_TARGET" "$COPILOT_PROMPTS_TARGET/$MANAGED_PROMPTS_MANIFEST" "$CURRENT_MANAGED_PROMPTS"
  cp -R "$COPILOT_PROMPTS_SOURCE"/. "$COPILOT_PROMPTS_TARGET/"
  cp "$CURRENT_MANAGED_PROMPTS" "$COPILOT_PROMPTS_TARGET/$MANAGED_PROMPTS_MANIFEST"
fi

mkdir -p "$OPENCODE_PLUGINS_TARGET"
mkdir -p "$OPENCODE_CORE_TARGET"
# Migrate only the managed core file, preserving unrelated user plugin files.
rm -f "$OPENCODE_CORE_TARGET/router-core.js" "$OPENCODE_PLUGINS_TARGET/core/router-core.js"
rmdir "$OPENCODE_PLUGINS_TARGET/core" 2>/dev/null || true
cp "$OPENCODE_CORE_SOURCE/router-core.js" "$OPENCODE_CORE_TARGET/router-core.js"
rm -f "$OPENCODE_PLUGINS_TARGET/agent-skills-router.mjs"
rm -rf "$OPENCODE_PLUGINS_TARGET/agent-skills-router"
rm -f "$OPENCODE_PLUGINS_TARGET/agent-skills-sidebar.tsx"
mkdir -p "$OPENCODE_PLUGINS_TARGET/agent-skills-router"
for plugin_file in package.json server.mjs tui.tsx sidebar-status.js; do
  cp "$OPENCODE_PLUGINS_SOURCE/agent-skills-router/$plugin_file" "$OPENCODE_PLUGINS_TARGET/agent-skills-router/$plugin_file"
done

# V2 plugins import their host API from the global OpenCode package root.
installed_plugin_version=""
if [ -f "$OPENCODE_DIR/node_modules/@opencode/plugin/package.json" ]; then
  installed_plugin_version="$(node -p "require('$OPENCODE_DIR/node_modules/@opencode/plugin/package.json').version" 2>/dev/null || true)"
fi
if [ "$installed_plugin_version" != "2.0.3" ] || [ ! -f "$OPENCODE_DIR/package-lock.json" ]; then
  command -v npm >/dev/null 2>&1 || { echo "npm is required to install @opencode/plugin" >&2; exit 1; }
  npm install --prefix "$OPENCODE_DIR" --package-lock=true --ignore-scripts --save-exact @opencode/plugin@2.0.3 >/dev/null
fi

# Install rules for OpenCode.
mkdir -p "$OPENCODE_RULES_TARGET"
for rule in coding-standards.md agent-skills-kit.md workflow.md; do
  rm -f "$OPENCODE_RULES_TARGET/$rule"
  if [ -f "$OPENCODE_RULES_SOURCE/$rule" ]; then
    cp "$OPENCODE_RULES_SOURCE/$rule" "$OPENCODE_RULES_TARGET/$rule"
  fi
done
write_opencode_agents_section
OPENCODE_JSON="$OPENCODE_DIR/opencode.json"
if [ ! -f "$OPENCODE_JSON" ]; then
  printf '{}\n' > "$OPENCODE_JSON"
fi
node -e "
    var fs=require('fs'), path=require('path'), f='$OPENCODE_JSON';
    var c=JSON.parse(fs.readFileSync(f,'utf-8'));
    c.instructions=Array.isArray(c.instructions)?c.instructions:(c.instructions==null?[]:[c.instructions]);
    var rules=['./rules/coding-standards.md','./rules/agent-skills-kit.md'];
    for(var i=0;i<rules.length;i++){if(!c.instructions.includes(rules[i])){c.instructions.push(rules[i]);}}
    c.instructions=c.instructions.filter(function(rule){return rule!=='./rules/workflow.md';});
    c.plugins=c.plugins||[];
    c.plugins=c.plugins.filter(function(p){return p!=='./plugins/nebu-skills-router.mjs'&&p!=='./plugins/nebu-skills-router.js'&&p!=='./plugins/agent-skills-router.mjs';});
    var p='./plugins/agent-skills-router';
    c.plugins=c.plugins.filter(function(value){return value!==p;});
    delete c.plugin;
    c.permission=c.permission||{};
    c.permission.external_directory=c.permission.external_directory||{};
    var ocPath=path.resolve(process.argv[1])+'/**';
    if(c.permission.external_directory[ocPath]!=='allow'){c.permission.external_directory[ocPath]='allow';}
    fs.writeFileSync(f,JSON.stringify(c,null,2)+'\n');
  " "$OPENCODE_DIR"

# TUI plugins have no directory auto-discovery: OpenCode only loads TUI entries
# listed in tui.json. Register the router's sidebar entry here and retire the
# legacy standalone sidebar plugin so the old widget cannot keep rendering.
OPENCODE_TUI_JSON="$OPENCODE_DIR/tui.json"
if [ ! -f "$OPENCODE_TUI_JSON" ]; then
  printf '{}\n' > "$OPENCODE_TUI_JSON"
fi
node -e "
    var fs=require('fs'), f='$OPENCODE_TUI_JSON';
    var c=JSON.parse(fs.readFileSync(f,'utf-8'));
    c.plugin=Array.isArray(c.plugin)?c.plugin:[];
    var p='./plugins/agent-skills-router/tui.tsx';
    var legacy='./plugins/agent-skills-sidebar.tsx';
    c.plugin=c.plugin.filter(function(entry){return entry!==legacy&&entry!==p;});
    c.plugin.push(p);
    fs.writeFileSync(f,JSON.stringify(c,null,2)+'\n');
  "

# Wire Claude Code: plugin via the claude CLI when available, otherwise per-skill links; never replace user skills.
claude_mode="$(resolve_claude_mode)"
claude_result="skipped"
if [ "$claude_mode" != "off" ]; then
  mkdir -p "$CLAUDE_RULES_TARGET"
  write_claude_rules_file
  install_claude_coding_standards
  if grep -qF "# ASK Workflow Mandate" "$CLAUDE_RULES_TARGET/workflow.md" 2>/dev/null; then
    rm -f "$CLAUDE_RULES_TARGET/workflow.md"
  fi
  if [ "$claude_mode" = "plugin" ] && install_claude_plugin; then
    remove_claude_commands
    claude_result="plugin"
  else
    [ "$claude_mode" = "plugin" ] && echo "Claude plugin install failed; falling back to per-skill links." >&2
    link_claude_skills
    install_claude_commands
    claude_result="skills"
  fi
fi

# Install the dsh-optimized skill variant and routing guidance when dsh is
# present (a reachable `dsh` binary or an existing dsh home). The generated
# variant shadows the canonical shared copy for dsh because the user root
# (~/.dsh/skills) outranks the shared agents root (~/.agents/skills).
if command -v dsh >/dev/null 2>&1 || [ -d "$DSH_HOME" ]; then
  mkdir -p "$DSH_HOME"
  DSH_SKILLS_SOURCE="$(node -e 'process.stdout.write(require("fs").mkdtempSync(require("path").join(process.argv[1], ".ask-dsh-stage-")))' "$DSH_HOME")" || {
    echo "Failed to create dsh skill staging directory in $DSH_HOME." >&2
    exit 1
  }
  if ! node "$SCRIPT_DIR/export-platform-skills.js" --dsh-destination "$DSH_SKILLS_SOURCE"; then
    echo "Failed to generate dsh skills; existing dsh skills were not synchronized." >&2
    exit 1
  fi

  dsh_installed_count="$(sync_dsh_skills)"
  write_dsh_agents_section
  dsh_preset_state="$(install_dsh_preset)"
  if install_dsh_panel_widget; then
    manage_web_patch_row
  fi
  write_install_metadata "$REPO_ROOT" "dsh" "$DSH_HOME" "$DSH_METADATA_FILE"
else
  echo "Skipped dsh install because dsh is not on PATH and $DSH_HOME does not exist."
  dsh_installed_count=""
fi

mkdir -p "$AGENTS_DIR"
write_install_metadata "$REPO_ROOT" "shared-agents" "$AGENTS_DIR" "$INSTALL_METADATA_FILE"

echo "Installed ${installed_count} agent-skills-kit to $SHARED_SKILLS_TARGET"
if [ -d "$CODEX_HOME" ]; then
  echo "Codex discovers ASK skills natively from $SHARED_SKILLS_TARGET (no duplicate Codex skill tree created)"
else
  echo "Codex support uses native discovery from $SHARED_SKILLS_TARGET; no $CODEX_HOME config was changed"
fi
echo "Installed Copilot instructions to $COPILOT_INSTRUCTIONS_FILE"
echo "Installed OpenCode commands to $OPENCODE_COMMANDS_TARGET"
echo "Installed Copilot/VS Code prompt files to $COPILOT_PROMPTS_TARGET"
echo "Installed OpenCode router core to $OPENCODE_CORE_TARGET"
echo "Installed OpenCode router package to $OPENCODE_PLUGINS_TARGET/agent-skills-router"
echo "Installed OpenCode rules to $OPENCODE_RULES_TARGET/coding-standards.md"
echo "Installed OpenCode agent-skills-kit usage guide to $OPENCODE_RULES_TARGET/agent-skills-kit.md"
echo "Installed OpenCode workflow guidance to $OPENCODE_AGENTS_FILE"
case "$claude_result" in
  plugin) echo "Installed Claude Code rules to $CLAUDE_RULES_FILE and the $CLAUDE_PLUGIN_ID plugin" ;;
  skills) echo "Installed Claude Code rules to $CLAUDE_RULES_FILE and linked ASK skills into $CLAUDE_SKILLS_TARGET" ;;
  *) echo "Skipped Claude Code setup (ASK_CLAUDE_MODE=$CLAUDE_MODE; no claude CLI and $CLAUDE_DIR does not exist)." ;;
esac
if [ -n "$dsh_installed_count" ]; then
  echo "Installed ${dsh_installed_count} dsh skills to $DSH_SKILLS_TARGET"
  echo "Added dsh routing guidance to $DSH_AGENTS_FILE"
  case "$dsh_preset_state" in
    new) echo "Installed ask-kit dsh agent preset (copy of standard + router row) to $DSH_PRESET_TARGET" ;;
    refresh) echo "Refreshed ask-kit dsh agent preset router files at $DSH_PRESET_TARGET" ;;
    *) echo "Skipped dsh preset install; see warning above." ;;
  esac
  echo "Wrote dsh install metadata to $DSH_METADATA_FILE"
fi
echo "Wrote install metadata to $INSTALL_METADATA_FILE"
echo "Removed previous managed skill copies from editor-specific skill roots when present."
echo "Restart VS Code / OpenCode / Claude Code / dsh if the new files are not picked up immediately."
