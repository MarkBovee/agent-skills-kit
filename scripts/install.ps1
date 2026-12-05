[CmdletBinding()]
param(
    [string]$AgentsDir = (Join-Path $HOME ".agents"),
    [string]$CodexHome = $(if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME ".codex" }),
    [string]$CopilotDir = (Join-Path $HOME ".copilot"),
    [string]$OpencodeDir = $(if ($env:XDG_CONFIG_HOME) { Join-Path $env:XDG_CONFIG_HOME "opencode" } else { Join-Path $HOME ".config\opencode" }),
    [string]$ClaudeDir = (Join-Path $HOME ".claude"),
    [string]$DshHome = $(if ($env:DSH_HOME) { $env:DSH_HOME } else { Join-Path $HOME ".dsh" }),
    [string]$ClaudeMode = $(if ($env:ASK_CLAUDE_MODE) { $env:ASK_CLAUDE_MODE } else { "auto" }),
    [switch]$UninstallClaude
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "release-helpers.ps1")

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot ".." )).Path
$sharedSkillsSource = Join-Path $repoRoot "skills"
$copilotInstructionsSource = Join-Path $repoRoot ".github\copilot-instructions.md"
$opencodeCommandsSource = Join-Path $repoRoot ".opencode\commands"
$copilotPromptsSource = Join-Path $repoRoot ".github\prompts"
$opencodeCoreSource = Join-Path $repoRoot "core"
$opencodePluginsSource = Join-Path $repoRoot "plugins"
$opencodeRulesSource = Join-Path $repoRoot "rules"
$claudeRulesSource = Join-Path $repoRoot "rules\claude"
$dshSkillsSource = ""

$sharedSkillsTarget = Join-Path $AgentsDir "skills"
$copilotSkillsTarget = Join-Path $CopilotDir "skills"
$copilotInstructionsTarget = Join-Path $CopilotDir "instructions"
$copilotInstructionsFile = Join-Path $copilotInstructionsTarget "agent-skills-kit.instructions.md"
$copilotPromptsTarget = Join-Path $CopilotDir "prompts"
$opencodeCommandsTarget = Join-Path $OpencodeDir "commands"
$opencodeCoreTarget = Join-Path $OpencodeDir "core"
$opencodeSkillsTarget = Join-Path $OpencodeDir "skills"
$opencodePluginsTarget = Join-Path $OpencodeDir "plugins"
$opencodeRulesTarget = Join-Path $OpencodeDir "rules"
$opencodeAgentsFile = Join-Path $OpencodeDir "AGENTS.md"
$claudeSkillsTarget = Join-Path $ClaudeDir "skills"
$claudeCommandsSource = Join-Path $repoRoot "commands"
$claudeCommandsTarget = Join-Path $ClaudeDir "commands"
$claudeRulesTarget = Join-Path $ClaudeDir "rules"
$claudeRulesFile = Join-Path $claudeRulesTarget "agent-skills-kit.md"
$claudePluginId = "agent-skills-kit@agent-skills-kit"
$claudeRulesMarker = "<!-- agent-skills-kit:managed -->"
$dshSkillsTarget = Join-Path $DshHome "skills"
$dshAgentsFile = Join-Path $DshHome "AGENTS.md"
$dshMetadataFile = Join-Path $DshHome ".agent-skills-kit-dsh-install.txt"
$dshPresetId = "ask-kit"
$dshPresetTarget = Join-Path $DshHome ".agent-presets\$dshPresetId"
$dshPresetRowId = "ask-kit-router"
$dshRouterSource = Join-Path $repoRoot "plugins\agent-skills-router.dsh.mjs"
$dshRouterCoreSource = Join-Path $repoRoot "core\router-core.js"
$dshPanelSource = Join-Path $repoRoot "plugins\dsh-panel-widget"
$dshClientPluginsTarget = Join-Path $DshHome "client-plugins"
$dshPanelTarget = Join-Path $dshClientPluginsTarget "ask-kit-panel"
$dshPanelPackage = "ask-kit-panel"
$dshPatchRowId = $dshPanelPackage
$dshProfilesNodeModules = Join-Path $DshHome "profiles\node_modules"
$dshWebPatchFile = Join-Path $DshHome "profiles\web\cordis.patch.yml"
$dshPatchMarker = "# ── agent-skills-kit: ask-kit panel widget (managed) ──"
$installMetadataFile = Join-Path $AgentsDir ".agent-skills-kit-install.txt"
$managedSkillsManifest = ".ask-managed-skills.txt"
$managedCommandsManifest = ".ask-managed-commands.txt"
$managedPromptsManifest = ".ask-managed-prompts.txt"
$dshSectionMarker = "<!-- agent-skills-kit:dsh -->"
$opencodeSectionMarker = "<!-- agent-skills-kit:opencode -->"

# Show compact interactive installer identity without polluting scripted output.
function Show-AskBanner {
    if ([Console]::IsOutputRedirected -or $env:CI) {
        return
    }

    $useColor = -not $env:NO_COLOR -and $env:TERM -ne "dumb"
    $locale = if ($env:LC_ALL) { $env:LC_ALL } elseif ($env:LC_CTYPE) { $env:LC_CTYPE } else { $env:LANG }
    $useUnicode = $env:TERM -ne "dumb" -and $locale -notmatch '^(C|POSIX)([.@].*)?$'
    if ($useColor -and $useUnicode) {
        Write-Host ""
        Write-Host "╭──────────────────────────────────────────────╮" -ForegroundColor DarkCyan
        Write-Host "│  ASK · Agent Skills Kit                      │" -ForegroundColor DarkCyan
        Write-Host "│  Workflow skills for coding agents           │" -ForegroundColor DarkCyan
        Write-Host "╰──────────────────────────────────────────────╯" -ForegroundColor DarkCyan
        Write-Host ""
        return
    }

    Write-Host ""
    Write-Host "ASK - Agent Skills Kit"
    Write-Host "Workflow skills for coding agents"
    Write-Host ""
}

# Remove files from the pre-ASK installer without touching user-owned content.
function Remove-LegacyInstallArtifacts {
    $legacyPaths = @(
        (Join-Path $AgentsDir ".nebu-skills-install.txt"),
        (Join-Path $sharedSkillsTarget ".nebu-managed-skills.txt"),
        (Join-Path $CopilotDir ".nebu-skills-install.txt"),
        (Join-Path $copilotInstructionsTarget "nebu-skills.instructions.md"),
        (Join-Path $CopilotDir "mcp-config.json.nebu-ctx.bak"),
        (Join-Path $OpencodeDir "opencode.json.nebu-ctx.bak"),
        (Join-Path $opencodePluginsTarget "nebu-ctx.ts"),
        (Join-Path $opencodePluginsTarget "nebu-ctx.ts.nebu-ctx.bak"),
        (Join-Path $opencodePluginsTarget "nebu-skills-router.js"),
        (Join-Path $opencodeRulesTarget "nebu-ctx.md"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-redirect-native"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-redirect-native.nebu-ctx.bak"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-redirect.sh"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-redirect.sh.nebu-ctx.bak"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-rewrite-native"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-rewrite-native.nebu-ctx.bak"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-rewrite.sh"),
        (Join-Path $ClaudeDir "hooks\nebu-ctx-rewrite.sh.nebu-ctx.bak"),
        (Join-Path $ClaudeDir "rules\nebu-ctx.md"),
        (Join-Path $ClaudeDir "rules\nebu-skills.md")
    )

    foreach ($legacyPath in $legacyPaths) {
        if (Test-Path -LiteralPath $legacyPath) {
            Remove-Item -LiteralPath $legacyPath -Recurse -Force
        }
    }
}

# Render installer identity before file operations begin.
Show-AskBanner

# Write the Claude rule file from the shared workflow mandate (single source: rules/workflow.md).
function Write-ClaudeRulesFile {
    $workflow = Get-Content -LiteralPath (Join-Path $opencodeRulesSource "workflow.md") -Raw
    $lines = @(
        $claudeRulesMarker,
        $workflow.TrimEnd(),
        "",
        '- ASK skills are native Agent Skills with the id `ask-<name>` (for example `ask-develop`); the guidance above names them without the prefix.',
        '- Follow the Test budget in `ask-verification`; `strict tests` restores TDD and a regression test per fix.'
    )
    ($lines -join "`n") + "`n" | Set-Content -LiteralPath $claudeRulesFile -NoNewline
}

# Decide how Claude Code is wired: plugin (via the claude CLI), skills (per-skill links), or off.
function Resolve-ClaudeMode {
    if ($ClaudeMode -in @("plugin", "skills", "off")) { return $ClaudeMode }
    if (Get-Command claude -ErrorAction SilentlyContinue) { return "plugin" }
    if (Test-Path -LiteralPath $ClaudeDir) { return "skills" }
    return "off"
}

# Tell whether a path lies strictly below a root directory. Whole path segments are compared, so a sibling that only shares a
# prefix (skills-backup next to skills) does not count. Ordinal everywhere except Windows, so a case-different path is never
# claimed as ours (fail-safe: the link is kept).
function Test-PathIsUnder {
    param([string]$Path, [string]$Root)

    $separator = [System.IO.Path]::DirectorySeparatorChar
    $comparison = if ($separator -eq '\') { [System.StringComparison]::OrdinalIgnoreCase } else { [System.StringComparison]::Ordinal }
    $normalizedRoot = $Root.Replace('/', $separator).TrimEnd($separator) + $separator
    return $Path.Replace('/', $separator).StartsWith($normalizedRoot, $comparison)
}

# Resolve the shared skills root to an absolute path without requiring it to exist, so relative -AgentsDir values compare correctly.
function Get-ResolvedSharedSkillsRoot {
    return $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($sharedSkillsTarget)
}

# Remove only ASK-owned links from the Claude skill root; real directories and foreign links stay untouched.
function Remove-AskClaudeSkillLinks {
    if (-not (Test-Path -LiteralPath $claudeSkillsTarget)) { return }
    $root = Get-Item -LiteralPath $claudeSkillsTarget -Force
    if ($root.LinkType) {
        # Legacy installs replaced the whole directory with a link to the shared root; drop just that link.
        if ($root.Target -contains $sharedSkillsTarget) { $root.Delete() }
        return
    }
    $resolvedSharedRoot = Get-ResolvedSharedSkillsRoot
    foreach ($entry in Get-ChildItem -LiteralPath $claudeSkillsTarget -Force -Filter "ask-*") {
        if ($entry.LinkType -and (Test-PathIsUnder -Path ([string]($entry.Target | Select-Object -First 1)) -Root $resolvedSharedRoot)) { $entry.Delete() }
    }
}

# Link each managed skill into the Claude skill root without replacing anything the user owns.
function Link-ClaudeSkills {
    param([string[]]$SkillNames)
    New-Item -ItemType Directory -Force -Path $claudeSkillsTarget | Out-Null
    # Link to the absolute root: a relative target resolves against the link's own directory and would dangle.
    $resolvedSharedRoot = Get-ResolvedSharedSkillsRoot
    foreach ($skillName in $SkillNames) {
        $linkPath = Join-Path $claudeSkillsTarget $skillName
        $targetPath = Join-Path $resolvedSharedRoot $skillName
        if (Test-Path -LiteralPath $linkPath) {
            $existing = Get-Item -LiteralPath $linkPath -Force
            if (-not $existing.LinkType) {
                Write-Warning "Skipped Claude skill link for ${skillName}: a user-owned directory already exists."
                continue
            }
            $existing.Delete()
        }
        try { New-Item -ItemType SymbolicLink -Path $linkPath -Target $targetPath | Out-Null }
        catch { New-Item -ItemType Junction -Path $linkPath -Target $targetPath | Out-Null }
    }
}

# Copy the unprefixed slash commands (/gh-inbox) into ~/.claude/commands for skills mode, tracked by manifest so
# retired commands disappear and user-owned commands stay. Plugin mode gets them from the plugin instead.
function Install-ClaudeCommands {
    if (-not (Test-Path -LiteralPath $claudeCommandsSource)) { return }
    New-Item -ItemType Directory -Force -Path $claudeCommandsTarget | Out-Null
    $currentNames = @(Get-ChildItem -LiteralPath $claudeCommandsSource -File | ForEach-Object { $_.Name })
    $manifestPath = Join-Path $claudeCommandsTarget $managedCommandsManifest
    $previousNames = @(Get-Content -LiteralPath $manifestPath -ErrorAction SilentlyContinue)
    Remove-MissingManagedFiles -TargetPath $claudeCommandsTarget -PreviousManifestPath $manifestPath -CurrentFileNames $currentNames
    $installedNames = @()
    foreach ($commandFile in Get-ChildItem -LiteralPath $claudeCommandsSource -File) {
        # A same-named file we never installed is the user's: keep it, and leave it out of the manifest so it is never removed.
        if ((Test-Path -LiteralPath (Join-Path $claudeCommandsTarget $commandFile.Name)) -and ($previousNames -notcontains $commandFile.Name)) {
            Write-Warning "Skipped Claude command $($commandFile.Name): a user-owned file already exists."
            continue
        }
        Copy-Item -LiteralPath $commandFile.FullName -Destination $claudeCommandsTarget -Force
        $installedNames += $commandFile.Name
    }
    $installedNames | Set-Content -LiteralPath $manifestPath
}

# Remove only the commands this installer copied (plugin mode and uninstall); user-owned files stay.
function Remove-ClaudeCommands {
    if (-not (Test-Path -LiteralPath $claudeCommandsTarget)) { return }
    $manifestPath = Join-Path $claudeCommandsTarget $managedCommandsManifest
    Remove-MissingManagedFiles -TargetPath $claudeCommandsTarget -PreviousManifestPath $manifestPath -CurrentFileNames @()
    Remove-Item -LiteralPath $manifestPath -Force -ErrorAction SilentlyContinue
    if (-not (Get-ChildItem -LiteralPath $claudeCommandsTarget -Force)) { Remove-Item -LiteralPath $claudeCommandsTarget -Force }
}

# Choose the marketplace source: ASK_MARKETPLACE_SOURCE wins, a temporary release worktree must not be registered
# (Claude Code keeps the path and the plugin fails to load once it is gone), anything else registers the checkout.
function Resolve-MarketplaceSource {
    if ($env:ASK_MARKETPLACE_SOURCE) { return $env:ASK_MARKETPLACE_SOURCE }
    if ((Split-Path -Leaf $repoRoot) -like "agent-skills-kit-release-*") { return $askMarketplaceGitHubSource }
    return $repoRoot
}

# Install the ASK plugin through the claude CLI; returns $false when the CLI path fails. A dangling or temporary
# directory registration is replaced; a live user-chosen one is kept and not re-added.
function Install-ClaudePlugin {
    try {
        $registered = Get-RegisteredMarketplaceDirectory
        if (-not (Test-LiveUserMarketplace -Registered $registered)) {
            if ($registered) { & claude plugin marketplace remove agent-skills-kit *> $null }
            & claude plugin marketplace add (Resolve-MarketplaceSource) *> $null
        }
        & claude plugin install $claudePluginId --scope user *> $null
        return ($LASTEXITCODE -eq 0)
    }
    catch { return $false }
}

# Install the path-scoped coding standards: a small always-loaded core plus per-language files that Claude Code
# loads only when a matching file is read or edited (generated by scripts/export-claude-coding-standards.js).
function Install-ClaudeCodingStandards {
    $sources = @(Get-ChildItem -LiteralPath $claudeRulesSource -Filter "*.md" -File -ErrorAction SilentlyContinue)
    if ($sources.Count -eq 0) { throw "Claude coding standards not found: $claudeRulesSource" }
    foreach ($source in $sources) {
        Copy-Item -LiteralPath $source.FullName -Destination (Join-Path $claudeRulesTarget $source.Name) -Force
    }
}

# Remove the Claude rules this installer generated, leaving user-written rule files alone.
function Remove-ClaudeRules {
    if ((Test-Path -LiteralPath $claudeRulesFile) -and (Select-String -LiteralPath $claudeRulesFile -SimpleMatch $claudeRulesMarker -Quiet)) {
        Remove-Item -LiteralPath $claudeRulesFile -Force
    }
    # Only files identical to the generated ones are ours; a user-edited copy stays.
    foreach ($source in @(Get-ChildItem -LiteralPath $claudeRulesSource -Filter "*.md" -File -ErrorAction SilentlyContinue)) {
        $installed = Join-Path $claudeRulesTarget $source.Name
        if ((Test-Path -LiteralPath $installed) -and ((Get-FileHash -LiteralPath $installed).Hash -eq (Get-FileHash -LiteralPath $source.FullName).Hash)) {
            Remove-Item -LiteralPath $installed -Force
        }
    }
    # Earlier installs copied the full canonical file instead of the split set.
    $standards = Join-Path $claudeRulesTarget "coding-standards.md"
    $standardsSource = Join-Path $opencodeRulesSource "coding-standards.md"
    if ((Test-Path -LiteralPath $standards) -and ((Get-FileHash -LiteralPath $standards).Hash -eq (Get-FileHash -LiteralPath $standardsSource).Hash)) {
        Remove-Item -LiteralPath $standards -Force
    }
}

# Undo the whole Claude Code integration: plugin, links, and generated rules.
function Uninstall-Claude {
    if (Get-Command claude -ErrorAction SilentlyContinue) {
        & claude plugin uninstall $claudePluginId *> $null
        & claude plugin marketplace remove agent-skills-kit *> $null
    }
    Remove-AskClaudeSkillLinks
    Remove-ClaudeCommands
    Remove-ClaudeRules
    "Removed ASK from Claude Code (plugin, skill links, commands, generated rules)."
}

# Append managed workflow guidance without replacing user-owned OpenCode rules.
function Write-OpencodeAgentsSection {
    $workflowSource = Join-Path $opencodeRulesSource "workflow.md"
$section = @"
$opencodeSectionMarker
$(Get-Content -LiteralPath $workflowSource -Raw)
<!-- /agent-skills-kit:opencode -->
"@
    New-Item -ItemType Directory -Force -Path $OpencodeDir | Out-Null
    if (Test-Path -LiteralPath $opencodeAgentsFile) {
        $existing = Get-Content -LiteralPath $opencodeAgentsFile -Raw
        if ($existing.Contains($opencodeSectionMarker)) {
            $updated = [regex]::Replace($existing, '(?s)<!-- agent-skills-kit:opencode -->.*?(<!-- /agent-skills-kit:opencode -->|$)', $section)
            Set-Content -LiteralPath $opencodeAgentsFile -Value $updated -NoNewline
            return
        }
    }
    Add-Content -LiteralPath $opencodeAgentsFile -Value $section
}

# Append the always-on dsh routing guidance to $DSH_HOME/AGENTS.md exactly once.
# The section is marker-delimited and only written when the marker is absent,
# so existing user instruction content is never rewritten or clobbered.
function Write-DshAgentsSection {
$section = @"

$dshSectionMarker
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
"@

    if (Test-Path -LiteralPath $dshAgentsFile) {
        $existing = Get-Content -LiteralPath $dshAgentsFile -Raw -ErrorAction SilentlyContinue
        if ($existing -and $existing.Contains($dshSectionMarker)) {
            $updated = [regex]::Replace($existing, '(?s)<!-- agent-skills-kit:dsh -->.*?(<!-- /agent-skills-kit:dsh -->|$)', $section)
            Set-Content -LiteralPath $dshAgentsFile -Value $updated -NoNewline
            return
        }
    }

    New-Item -ItemType Directory -Force -Path $DshHome | Out-Null
    Add-Content -LiteralPath $dshAgentsFile -Value $section -NoNewline
    Add-Content -LiteralPath $dshAgentsFile -Value "`n"
}

# Locate the deployed dsh package's shipped standard preset directory.
function Find-DshStandardPreset {
    $dshCommand = Get-Command dsh -ErrorAction SilentlyContinue
    if ($dshCommand) {
        $current = Split-Path -Parent $dshCommand.Source
        while ($current -and -not (Test-Path -LiteralPath (Join-Path $current "package.json"))) {
            $parent = Split-Path -Parent $current
            if ($parent -eq $current) { break }
            $current = $parent
        }

        if ($current) {
            $candidate = Join-Path $current "config\agent-presets\standard"
            if (Test-Path -LiteralPath (Join-Path $candidate "agent.cordis.yml")) {
                return $candidate
            }
        }
    }

    $npmRoot = & npm root -g 2>$null
    if ($LASTEXITCODE -eq 0 -and $npmRoot) {
        $candidate = Join-Path $npmRoot "@deepseek-ai\dsh\config\agent-presets\standard"
        if (Test-Path -LiteralPath (Join-Path $candidate "agent.cordis.yml")) {
            return $candidate
        }
    }

    return $null
}

# Install (or refresh the managed parts of) the ask-kit agent preset. The
# composition is copied once from the deployed standard preset; the kit's own
# preset metadata replaces the copied one on first install only, so user edits
# survive. Only this kit's plugin file and vendored core are rewritten on every
# install. Returns "new", "refresh", or $null when skipped.
function Install-DshPreset {
    $state = "new"
    $composition = Join-Path $dshPresetTarget "agent.cordis.yml"
    if (-not (Test-Path -LiteralPath $composition)) {
        $standardDir = Find-DshStandardPreset
        if (-not $standardDir) {
            Write-Warning "Skipped dsh preset install: deployed standard preset not found."
            return $null
        }

        # Create nothing until the source resolves, so a skip leaves no broken roster entry.
        New-Item -ItemType Directory -Force -Path $dshPresetTarget | Out-Null
        Copy-Item -Path (Join-Path $standardDir "*") -Destination $dshPresetTarget -Recurse -Force
    }
    else {
        $state = "refresh"
    }

    New-Item -ItemType Directory -Force -Path (Join-Path $dshPresetTarget "plugins") | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $dshPresetTarget "vendor") | Out-Null
    Copy-Item -LiteralPath $dshRouterSource -Destination (Join-Path $dshPresetTarget "plugins\ask-kit-router.mjs") -Force
    Copy-Item -LiteralPath $dshRouterCoreSource -Destination (Join-Path $dshPresetTarget "vendor\router-core.js") -Force

    $presetMeta = Join-Path $dshPresetTarget "preset.yml"
    # Write the preset metadata on first install, and migrate it on refresh only
    # when the description is still the pre-English managed default, so a
    # user-edited description always survives.
$presetContent = @"
name: Agent Skills Kit
description: Standard coding agent with the ASK decision tree in every prompt, skill/review state tracking, and optional tool gating until a skill is loaded.
"@
    $isNewOrMigrate = $state -eq "new"
    if (-not $isNewOrMigrate -and (Test-Path -LiteralPath $presetMeta)) {
        # Exact whole-line match (case-sensitive), mirroring install.sh's
        # grep -qxF, so a user-edited description that merely contains the
        # old default is never overwritten. The Dutch string below is the
        # historical stale default, kept verbatim as the migration trigger.
        $oldManagedDefault = "description: Standaard codeer-agent met de ASK-beslisboom in elke prompt, skill/review-state tracking en optionele tool-gating tot een skill is geladen."
        $isNewOrMigrate = @(Get-Content -LiteralPath $presetMeta) -ccontains $oldManagedDefault
    }
    if ($isNewOrMigrate) {
        $presetContent | Set-Content -LiteralPath $presetMeta -NoNewline -Encoding UTF8
    }

    $compositionText = Get-Content -LiteralPath $composition -Raw
    if (-not $compositionText.Contains("- id: $dshPresetRowId")) {
        Add-Content -LiteralPath $composition -Encoding UTF8 -Value @"

# ── agent-skills-kit ──────────────────────────────────────────────────────

# Router row: injects the decision-tree section every model step, tracks
# per-session skill/review state, and optionally gates tools until a skill
# loads. Managed by agent-skills-kit install; set blockUntilSkillLoaded to
# true for OpenCode-parity gating.
- id: $dshPresetRowId
  name: ./plugins/ask-kit-router.mjs
  config:
    blockUntilSkillLoaded: false
"@
    }

    return $state
}

# Sync the generated dsh skill variant into the user-global dsh skill root.
function Sync-DshSkills {
    param([string[]]$CurrentSkillNames)

    New-Item -ItemType Directory -Force -Path $dshSkillsTarget | Out-Null
    Remove-LegacySkillInstalls -BasePath $dshSkillsTarget
    Remove-StaleSkillInstalls -BasePath $dshSkillsTarget
    Remove-MissingManagedSkills -TargetPath $dshSkillsTarget -PreviousManifestPath (Join-Path $dshSkillsTarget $managedSkillsManifest) -CurrentSkillNames $CurrentSkillNames

    $installedSkills = @()
    foreach ($skillDir in Get-ChildItem -LiteralPath $dshSkillsSource -Directory) {
        $destination = Join-Path $dshSkillsTarget $skillDir.Name
        if (Test-Path -LiteralPath $destination) {
            Remove-Item -LiteralPath $destination -Recurse -Force
        }

        Copy-Item -LiteralPath $skillDir.FullName -Destination $destination -Recurse
        $installedSkills += $skillDir.Name
    }

    $installedSkills | Set-Content -LiteralPath (Join-Path $dshSkillsTarget $managedSkillsManifest)
    return $installedSkills
}

# Install (or refresh) the dual-face panel widget package into the dsh client
# plugin root. The copy is unconditional so reinstalls always refresh managed
# files; output is identical on every run. Returns $false when the source
# package is absent so roster-row management can be skipped.
function Install-DshPanelWidget {
    if (-not (Test-Path -LiteralPath (Join-Path $dshPanelSource "package.json"))) {
        Write-Warning "Skipped dsh panel widget: source package not found at $dshPanelSource."
        return $false
    }

    New-Item -ItemType Directory -Force -Path $dshPanelTarget | Out-Null
    foreach ($fileName in @("package.json", "index.mjs", "client.js", "README.md")) {
        $sourceFile = Join-Path $dshPanelSource $fileName
        if (-not (Test-Path -LiteralPath $sourceFile)) { continue }
        Copy-Item -LiteralPath $sourceFile -Destination (Join-Path $dshPanelTarget $fileName) -Force
    }

    Link-DshPanelBundle

    Write-Host "Installed dsh panel widget package to $dshPanelTarget"
    return $true
}

# Link the installed panel package into the dsh profile's hoisted module root so
# its bare package name resolves for both the node loader (ESM import of the
# package's index.mjs) and the client-module registry (require.resolve of its
# package.json). A pre-existing unrelated file or directory is never removed.
function Link-DshPanelBundle {
    New-Item -ItemType Directory -Force -Path $dshProfilesNodeModules | Out-Null
    $linkPath = Join-Path $dshProfilesNodeModules $dshPanelPackage
    if (Test-Path -LiteralPath $linkPath) {
        $item = Get-Item -LiteralPath $linkPath
        if ($item.LinkType -eq "SymbolicLink") {
            if ($item.Target -eq $dshPanelTarget) { return }
            Remove-Item -LiteralPath $linkPath -Force
        }
        else {
            Write-Warning "Skipped dsh panel bundle link: unrelated path exists at $linkPath"
            return
        }
    }
    New-Item -ItemType SymbolicLink -Path $linkPath -Target $dshPanelTarget -ErrorAction Stop | Out-Null
    Write-Host "Linked dsh panel bundle $dshPanelPackage -> $dshPanelTarget"
}

# Idempotently manage the ask-kit-panel roster entry in the web profile patch
# layer under marker comments. Existing user content is never rewritten: a row
# that already carries our id is left alone; a file whose sole entry is the
# empty `[]` placeholder is rewritten in place keeping header comments; any
# other content gets the managed section appended after a blank separator.
function Set-DshWebPatchRow {
    if (-not (Test-Path -LiteralPath $dshWebPatchFile)) {
        Write-Warning "Skipped panel roster row: web profile patch file not found at $dshWebPatchFile."
        return
    }

    $patchText = [string](Get-Content -LiteralPath $dshWebPatchFile -Raw)
    if (-not $patchText.Contains("- id: $dshPatchRowId")) {
        $managedLines = @(
            $dshPatchMarker,
            "- insert:",
            "    - id: $dshPatchRowId",
            "      name: '$dshPanelPackage'"
        )
        $lines = @(Get-Content -LiteralPath $dshWebPatchFile)
        $nonCommentLines = @($lines | Where-Object { $_ -notmatch '^\s*#' -and $_.Trim().Length -gt 0 })
        $placeholderOnly = ($nonCommentLines.Count -eq 1 -and $nonCommentLines[0].Trim() -eq "[]")
        if ($placeholderOnly) {
            # Swap the placeholder for the managed section, header comments kept.
            # Written BOM-free so strict YAML readers on Windows PowerShell stay happy.
            $kept = @($lines | Where-Object { $_ -match '^\s*#' }) + $managedLines
            [System.IO.File]::WriteAllText($dshWebPatchFile, (($kept -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding($false)))
        }
        else {
            Add-Content -LiteralPath $dshWebPatchFile -Encoding UTF8 -Value ""
            Add-Content -LiteralPath $dshWebPatchFile -Encoding UTF8 -Value $managedLines
        }
    }

    Write-Host "Managed ask-kit-panel roster row in $dshWebPatchFile"
}

# Remove managed skills from one former install root without touching unrelated user content.
function Clear-OldSkillRoot {
    param([string]$TargetPath, [string[]]$CurrentSkillNames)

    if (-not (Test-Path -LiteralPath $TargetPath)) {
        return
    }

    $item = Get-Item -LiteralPath $TargetPath -Force
    if ($item.LinkType) {
        return
    }

    Remove-LegacySkillInstalls -BasePath $TargetPath
    Remove-StaleSkillInstalls -BasePath $TargetPath
    Remove-MissingManagedSkills -TargetPath $TargetPath -PreviousManifestPath (Join-Path $TargetPath $managedSkillsManifest) -CurrentSkillNames $CurrentSkillNames

    foreach ($skillName in $CurrentSkillNames) {
        $target = Join-Path $TargetPath $skillName
        if (Test-Path -LiteralPath $target) {
            Remove-Item -LiteralPath $target -Recurse -Force
        }
    }

    $manifestPath = Join-Path $TargetPath $managedSkillsManifest
    if (Test-Path -LiteralPath $manifestPath) {
        Remove-Item -LiteralPath $manifestPath -Force
    }

    # Mirror `rmdir` in install.sh: remove the root only when it is empty. Remove-Item without -Recurse would instead
    # prompt on a non-empty root, and its default answer deletes every child, including skills the user owns.
    try {
        [System.IO.Directory]::Delete($item.FullName)
    }
    catch {
    }
}

# Sync the canonical managed skills into the shared ~/.agents skill root.
function Sync-SharedSkills {
    param([string[]]$CurrentSkillNames)

    New-Item -ItemType Directory -Force -Path $sharedSkillsTarget | Out-Null
    Remove-LegacySkillInstalls -BasePath $sharedSkillsTarget
    Remove-StaleSkillInstalls -BasePath $sharedSkillsTarget
    Remove-MissingManagedSkills -TargetPath $sharedSkillsTarget -PreviousManifestPath (Join-Path $sharedSkillsTarget $managedSkillsManifest) -CurrentSkillNames $CurrentSkillNames

    $installedSkills = @()
    foreach ($skillDir in Get-ChildItem -LiteralPath $sharedSkillsSource -Directory) {
        $destination = Join-Path $sharedSkillsTarget $skillDir.Name
        if (Test-Path -LiteralPath $destination) {
            Remove-Item -LiteralPath $destination -Recurse -Force
        }

        Copy-Item -LiteralPath $skillDir.FullName -Destination $destination -Recurse
        $installedSkills += $skillDir.Name
    }

    $installedSkills | Set-Content -LiteralPath (Join-Path $sharedSkillsTarget $managedSkillsManifest)
    return $installedSkills
}

# Replace one directory path with a link to the shared skill root.
function Set-DirectoryLink {
    param([string]$LinkPath, [string]$TargetPath)

    if (Test-Path -LiteralPath $LinkPath) {
        $existingItem = Get-Item -LiteralPath $LinkPath -Force
        if ($existingItem.LinkType -and $existingItem.Target -contains $TargetPath) {
            return
        }

        Remove-Item -LiteralPath $LinkPath -Recurse -Force
    }

    try {
        New-Item -ItemType SymbolicLink -Path $LinkPath -Target $TargetPath | Out-Null
    }
    catch {
        New-Item -ItemType Junction -Path $LinkPath -Target $TargetPath | Out-Null
    }
}

if ($UninstallClaude) {
    Uninstall-Claude
    return
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    throw "node is required to export Copilot assets before install."
}

if (-not (Test-Path -LiteralPath $sharedSkillsSource)) {
    throw "Shared skills source directory not found: $sharedSkillsSource"
}

if (-not (Test-Path -LiteralPath $copilotInstructionsSource)) {
    throw "Copilot instructions source file not found: $copilotInstructionsSource"
}

if (-not (Test-Path -LiteralPath $opencodeCoreSource)) {
    throw "OpenCode core source directory not found: $opencodeCoreSource"
}

if (-not (Test-Path -LiteralPath $opencodePluginsSource)) {
    throw "OpenCode plugins source directory not found: $opencodePluginsSource"
}

$opencodeRulesFile = Join-Path $opencodeRulesSource "coding-standards.md"
if (-not (Test-Path -LiteralPath $opencodeRulesFile)) {
    throw "OpenCode rules source file not found: $opencodeRulesFile"
}

$generatedAssetsLockHeld = $false

try {
    Acquire-GeneratedAssetsLock -RepoRoot $repoRoot
    $generatedAssetsLockHeld = $true

    & $node.Source (Join-Path $PSScriptRoot "export-platform-skills.js")
    if ($LASTEXITCODE -ne 0) { throw "Failed to generate platform exports." }

    $currentSkillNames = Get-ManagedSkillNames -SourcePath $sharedSkillsSource
    Remove-LegacyInstallArtifacts
    $installedSkills = Sync-SharedSkills -CurrentSkillNames $currentSkillNames

    Clear-OldSkillRoot -TargetPath $copilotSkillsTarget -CurrentSkillNames $currentSkillNames
    Clear-OldSkillRoot -TargetPath $opencodeSkillsTarget -CurrentSkillNames $currentSkillNames
    Remove-AskClaudeSkillLinks
    Clear-OldSkillRoot -TargetPath $claudeSkillsTarget -CurrentSkillNames $currentSkillNames

    # Symlink managed ask skills into OpenCode skills dir for native discovery.
    New-Item -ItemType Directory -Force -Path $opencodeSkillsTarget | Out-Null
    foreach ($skillDir in Get-ChildItem -LiteralPath $sharedSkillsTarget -Directory) {
        $linkPath = Join-Path $opencodeSkillsTarget $skillDir.Name
        $targetPath = $skillDir.FullName
        Set-DirectoryLink -LinkPath $linkPath -TargetPath $targetPath
    }
    # Drop OpenCode links to skills retired from the pack: the shared sync above removed their targets, so they dangle.
    # Only symlinks and junctions that point into the shared skills root are ours; a user-owned ask-* link elsewhere stays.
    $resolvedSharedRoot = Get-ResolvedSharedSkillsRoot
    foreach ($staleLink in Get-ChildItem -LiteralPath $opencodeSkillsTarget -Force -Filter "ask-*" | Where-Object {
            $_.LinkType -in @("SymbolicLink", "Junction") `
                -and -not (Test-Path -LiteralPath $_.FullName -PathType Container) `
                -and (Test-PathIsUnder -Path ([string]($_.Target | Select-Object -First 1)) -Root $resolvedSharedRoot)
        }) {
        Remove-Item -LiteralPath $staleLink.FullName -Force
    }

    New-Item -ItemType Directory -Force -Path $copilotInstructionsTarget | Out-Null
    Copy-Item -LiteralPath $copilotInstructionsSource -Destination $copilotInstructionsFile -Force

    # Install OpenCode commands (global) and Copilot/VS Code prompt files (user profile).
    # Both targets are managed-by-manifest so commands retired from the pack disappear
    # on reinstall instead of surviving forever as ghost slash-commands.
    if (Test-Path -LiteralPath $opencodeCommandsSource) {
        New-Item -ItemType Directory -Force -Path $opencodeCommandsTarget | Out-Null
        $currentCommandNames = @(Get-ChildItem -LiteralPath $opencodeCommandsSource -Force | ForEach-Object { $_.Name })
        Remove-MissingManagedFiles -TargetPath $opencodeCommandsTarget -PreviousManifestPath (Join-Path $opencodeCommandsTarget $managedCommandsManifest) -CurrentFileNames $currentCommandNames
        foreach ($commandFile in Get-ChildItem -LiteralPath $opencodeCommandsSource -Force) {
            Copy-Item -LiteralPath $commandFile.FullName -Destination $opencodeCommandsTarget -Recurse -Force
        }
        $currentCommandNames | Set-Content -LiteralPath (Join-Path $opencodeCommandsTarget $managedCommandsManifest)
    }
    if (Test-Path -LiteralPath $copilotPromptsSource) {
        New-Item -ItemType Directory -Force -Path $copilotPromptsTarget | Out-Null
        $currentPromptNames = @(Get-ChildItem -LiteralPath $copilotPromptsSource -Force | ForEach-Object { $_.Name })
        Remove-MissingManagedFiles -TargetPath $copilotPromptsTarget -PreviousManifestPath (Join-Path $copilotPromptsTarget $managedPromptsManifest) -CurrentFileNames $currentPromptNames
        foreach ($promptFile in Get-ChildItem -LiteralPath $copilotPromptsSource -Force) {
            Copy-Item -LiteralPath $promptFile.FullName -Destination $copilotPromptsTarget -Recurse -Force
        }
        $currentPromptNames | Set-Content -LiteralPath (Join-Path $copilotPromptsTarget $managedPromptsManifest)
    }

    New-Item -ItemType Directory -Force -Path $opencodePluginsTarget | Out-Null
    $opencodePluginCoreTarget = Join-Path $opencodePluginsTarget "core"
    New-Item -ItemType Directory -Force -Path $opencodeCoreTarget | Out-Null
    # Migrate only the managed core file, preserving unrelated user plugin files.
    Remove-Item -LiteralPath (Join-Path $opencodeCoreTarget "router-core.js") -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $opencodePluginCoreTarget "router-core.js") -Force -ErrorAction SilentlyContinue
    if ((Test-Path -LiteralPath $opencodePluginCoreTarget) -and -not (Get-ChildItem -LiteralPath $opencodePluginCoreTarget -Force)) {
        Remove-Item -LiteralPath $opencodePluginCoreTarget -Force
    }

    Copy-Item -LiteralPath (Join-Path $opencodeCoreSource "router-core.js") -Destination (Join-Path $opencodeCoreTarget "router-core.js") -Force
    Remove-Item -LiteralPath (Join-Path $opencodePluginsTarget "agent-skills-router.mjs") -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath (Join-Path $opencodePluginsTarget "agent-skills-sidebar.tsx") -Force -ErrorAction SilentlyContinue
    $opencodeRouterTarget = Join-Path $opencodePluginsTarget "agent-skills-router"
    if (Test-Path -LiteralPath $opencodeRouterTarget) {
        Remove-Item -LiteralPath $opencodeRouterTarget -Recurse -Force
    }
    New-Item -ItemType Directory -Force -Path $opencodeRouterTarget | Out-Null
    foreach ($pluginFile in @("package.json", "server.mjs", "tui.tsx", "sidebar-status.js")) {
        Copy-Item -LiteralPath (Join-Path $opencodePluginsSource "agent-skills-router" $pluginFile) -Destination (Join-Path $opencodeRouterTarget $pluginFile) -Force
    }

    # V2 plugins import their host API from the global OpenCode package root.
    $opencodePluginDependency = Join-Path $OpencodeDir "node_modules/@opencode/plugin"
    $installedPluginVersion = $null
    $pluginPackageJson = Join-Path $opencodePluginDependency "package.json"
    if (Test-Path -LiteralPath $pluginPackageJson) {
        try { $installedPluginVersion = (Get-Content -LiteralPath $pluginPackageJson -Raw | ConvertFrom-Json).version } catch { $installedPluginVersion = $null }
    }
    if ($installedPluginVersion -ne "2.0.3" -or -not (Test-Path -LiteralPath (Join-Path $OpencodeDir "package-lock.json"))) {
        if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
            throw "npm is required to install @opencode/plugin"
        }
        npm install --prefix $OpencodeDir --package-lock=true --ignore-scripts --save-exact @opencode/plugin@2.0.3 | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Failed to install @opencode/plugin" }
    }

    # Install rules for OpenCode.
    New-Item -ItemType Directory -Force -Path $opencodeRulesTarget | Out-Null
    foreach ($rule in @("coding-standards.md", "agent-skills-kit.md", "workflow.md")) {
        $src = Join-Path $opencodeRulesSource $rule
        if (Test-Path -LiteralPath $src) {
            Copy-Item -LiteralPath $src -Destination (Join-Path $opencodeRulesTarget $rule) -Force
        }
    }
    Write-OpencodeAgentsSection

    # Patch opencode.json: add instructions, plugin entries, and permissions idempotently.
    $opencodeJsonPath = Join-Path $OpencodeDir "opencode.json"
    if (-not (Test-Path -LiteralPath $opencodeJsonPath)) {
        "{}" | Set-Content -LiteralPath $opencodeJsonPath
    }
    $cfg = Get-Content -LiteralPath $opencodeJsonPath -Raw | ConvertFrom-Json
    $changed = $false
        if ($cfg.PSObject.Properties.Match("instructions").Count -eq 0 -or $null -eq $cfg.instructions) {
            $cfg | Add-Member -NotePropertyName instructions -NotePropertyValue @() -Force
            $changed = $true
        } elseif ($cfg.instructions -isnot [System.Array]) {
            $cfg.instructions = @($cfg.instructions)
            $changed = $true
        }
        foreach ($ins in @("./rules/coding-standards.md", "./rules/agent-skills-kit.md")) {
            if ($ins -notin $cfg.instructions) { $cfg.instructions += $ins; $changed = $true }
        }
        if ("./rules/workflow.md" -in $cfg.instructions) {
            $cfg.instructions = @($cfg.instructions | Where-Object { $_ -ne "./rules/workflow.md" })
            $changed = $true
        }
        if ($cfg.PSObject.Properties.Match("plugins").Count -eq 0 -or $null -eq $cfg.plugins -or $cfg.plugins -isnot [System.Array]) {
            $cfg | Add-Member -NotePropertyName plugins -NotePropertyValue @() -Force
            $changed = $true
        }
        $legacyPlugins = @("./plugins/nebu-skills-router.mjs", "./plugins/nebu-skills-router.js", "./plugins/agent-skills-router.mjs")
        $filteredPlugins = @($cfg.plugins | Where-Object { $_ -notin $legacyPlugins })
        if ($filteredPlugins.Count -ne @($cfg.plugins).Count) {
            $cfg.plugins = $filteredPlugins
            $changed = $true
        }
        $pl = "./plugins/agent-skills-router"
        if ($pl -in $cfg.plugins) {
            $cfg.plugins = @($cfg.plugins | Where-Object { $_ -ne $pl })
            $changed = $true
        }
        if ($cfg.PSObject.Properties.Match("plugin").Count -gt 0) {
            $cfg.PSObject.Properties.Remove("plugin")
            $changed = $true
        }
        # Grant OpenCode access to its own config directory (needed for plugin/core/rules)
        if ($cfg.PSObject.Properties.Match("permission").Count -eq 0 -or $null -eq $cfg.permission -or $cfg.permission -isnot [System.Management.Automation.PSCustomObject]) {
            $cfg | Add-Member -NotePropertyName permission -NotePropertyValue ([pscustomobject]@{}) -Force
            $changed = $true
        }
        if ($cfg.permission.PSObject.Properties.Match("external_directory").Count -eq 0 -or $null -eq $cfg.permission.external_directory -or $cfg.permission.external_directory -isnot [System.Management.Automation.PSCustomObject]) {
            $cfg.permission | Add-Member -NotePropertyName external_directory -NotePropertyValue ([pscustomobject]@{}) -Force
            $changed = $true
        }
        $ocRoot = [System.IO.Path]::GetFullPath($OpencodeDir).TrimEnd([System.IO.Path]::DirectorySeparatorChar, [System.IO.Path]::AltDirectorySeparatorChar)
        $ocPath = "$ocRoot/**"
        $currentPermission = $cfg.permission.external_directory.PSObject.Properties[$ocPath]
        if (-not $currentPermission -or $currentPermission.Value -ne "allow") {
            $cfg.permission.external_directory | Add-Member -NotePropertyName $ocPath -NotePropertyValue "allow" -Force
            $changed = $true
        }
    if ($changed) { $cfg | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $opencodeJsonPath }

    # TUI plugins have no directory auto-discovery: OpenCode only loads TUI entries
    # listed in tui.json. Register the router's sidebar entry here and retire the
    # legacy standalone sidebar plugin so the old widget cannot keep rendering.
    $opencodeTuiJsonPath = Join-Path $OpencodeDir "tui.json"
    if (-not (Test-Path -LiteralPath $opencodeTuiJsonPath)) {
        "{}" | Set-Content -LiteralPath $opencodeTuiJsonPath
    }
    $tuiCfg = Get-Content -LiteralPath $opencodeTuiJsonPath -Raw | ConvertFrom-Json
    $tuiChanged = $false
    if ($tuiCfg.PSObject.Properties.Match("plugin").Count -eq 0 -or $null -eq $tuiCfg.plugin -or $tuiCfg.plugin -isnot [System.Array]) {
        $tuiCfg | Add-Member -NotePropertyName plugin -NotePropertyValue @() -Force
        $tuiChanged = $true
    }
    $tuiPluginSpec = "./plugins/agent-skills-router/tui.tsx"
    $legacyTuiPlugins = @("./plugins/agent-skills-sidebar.tsx")
    $normalizedTuiPlugins = @($tuiCfg.plugin | Where-Object { $_ -notin ($legacyTuiPlugins + $tuiPluginSpec) }) + $tuiPluginSpec
    if ($normalizedTuiPlugins.Count -ne @($tuiCfg.plugin).Count -or @($tuiCfg.plugin | Where-Object { $_ -eq $tuiPluginSpec }).Count -ne 1) {
        $tuiCfg.plugin = $normalizedTuiPlugins
        $tuiChanged = $true
    }
    if ($tuiChanged) { $tuiCfg | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $opencodeTuiJsonPath }

    # Wire Claude Code: plugin via the claude CLI when available, otherwise per-skill links; never replace user skills.
    $claudeResolvedMode = Resolve-ClaudeMode
    $claudeResult = "skipped"
    if ($claudeResolvedMode -ne "off") {
        New-Item -ItemType Directory -Force -Path $claudeRulesTarget | Out-Null
        Write-ClaudeRulesFile
        Install-ClaudeCodingStandards
        $legacyClaudeWorkflow = Join-Path $claudeRulesTarget "workflow.md"
        if ((Test-Path -LiteralPath $legacyClaudeWorkflow) -and (Select-String -LiteralPath $legacyClaudeWorkflow -SimpleMatch "# ASK Workflow Mandate" -Quiet)) {
            Remove-Item -LiteralPath $legacyClaudeWorkflow -Force
        }
        if ($claudeResolvedMode -eq "plugin" -and (Install-ClaudePlugin)) {
            Remove-ClaudeCommands
            $claudeResult = "plugin"
        }
        else {
            if ($claudeResolvedMode -eq "plugin") { Write-Warning "Claude plugin install failed; falling back to per-skill links." }
            Link-ClaudeSkills -SkillNames $currentSkillNames
            Install-ClaudeCommands
            $claudeResult = "skills"
        }
    }

    # Install the dsh-optimized skill variant and routing guidance when dsh is
    # present (a reachable `dsh` binary or an existing dsh home). The generated
    # variant shadows the canonical shared copy for dsh because the user root
    # (~/.dsh/skills) outranks the shared agents root (~/.agents/skills).
    $dshInstalledCount = $null
    $dshCommand = Get-Command dsh -ErrorAction SilentlyContinue
    if ($dshCommand -or (Test-Path -LiteralPath $DshHome)) {
        New-Item -ItemType Directory -Force -Path $DshHome | Out-Null
        $dshSkillsSource = & $node.Source -e 'process.stdout.write(require("fs").mkdtempSync(require("path").join(process.argv[1], ".ask-dsh-stage-")))' $DshHome
        if ($LASTEXITCODE -ne 0 -or -not $dshSkillsSource) { throw "Failed to create dsh skill staging directory in $DshHome." }
        & $node.Source (Join-Path $PSScriptRoot "export-platform-skills.js") --dsh-destination $dshSkillsSource
        if ($LASTEXITCODE -ne 0) { throw "Failed to generate dsh skills; existing dsh skills were not synchronized." }

        $currentDshSkillNames = Get-ManagedSkillNames -SourcePath $dshSkillsSource
        $dshInstalledSkills = Sync-DshSkills -CurrentSkillNames $currentDshSkillNames
        $dshInstalledCount = $dshInstalledSkills.Count
        Write-DshAgentsSection
        $dshPresetState = Install-DshPreset
        if (Install-DshPanelWidget) {
            Set-DshWebPatchRow
        }
        Write-InstallMetadata -RepoRoot $repoRoot -Platform "dsh" -InstallRoot $DshHome -OutputPath $dshMetadataFile
    }
    else {
        "Skipped dsh install because dsh is not on PATH and $DshHome does not exist."
    }

    New-Item -ItemType Directory -Force -Path $AgentsDir | Out-Null
    Write-InstallMetadata -RepoRoot $repoRoot -Platform "shared-agents" -InstallRoot $AgentsDir -OutputPath $installMetadataFile

    "Installed $($installedSkills.Count) agent-skills-kit to $sharedSkillsTarget"
    if (Test-Path -LiteralPath $CodexHome) {
        "Codex discovers ASK skills natively from $sharedSkillsTarget (no duplicate Codex skill tree created)"
    }
    else {
        "Codex support uses native discovery from $sharedSkillsTarget; no $CodexHome config was changed"
    }
    "Installed Copilot instructions to $copilotInstructionsFile"
    "Installed OpenCode commands to $opencodeCommandsTarget"
    "Installed Copilot/VS Code prompt files to $copilotPromptsTarget"
    "Installed OpenCode router core to $opencodeCoreTarget"
    "Installed OpenCode router package to $(Join-Path $opencodePluginsTarget 'agent-skills-router')"
    "Installed OpenCode rules to $(Join-Path $opencodeRulesTarget 'coding-standards.md')"
    "Installed OpenCode agent-skills-kit usage guide to $(Join-Path $opencodeRulesTarget 'agent-skills-kit.md')"
    "Installed OpenCode workflow guidance to $opencodeAgentsFile"
    switch ($claudeResult) {
        "plugin" { "Installed Claude Code rules to $claudeRulesFile and the $claudePluginId plugin" }
        "skills" { "Installed Claude Code rules to $claudeRulesFile and linked ASK skills into $claudeSkillsTarget" }
        default { "Skipped Claude Code setup (ASK_CLAUDE_MODE=$ClaudeMode; no claude CLI and $ClaudeDir does not exist)." }
    }
    if ($null -ne $dshInstalledCount) {
        "Installed $dshInstalledCount dsh skills to $dshSkillsTarget"
        "Added dsh routing guidance to $dshAgentsFile"
        switch ($dshPresetState) {
            "new" { "Installed ask-kit dsh agent preset (copy of standard + router row) to $dshPresetTarget" }
            "refresh" { "Refreshed ask-kit dsh agent preset router files at $dshPresetTarget" }
            default { "Skipped dsh preset install; see warning above." }
        }
        "Wrote dsh install metadata to $dshMetadataFile"
    }
    "Wrote install metadata to $installMetadataFile"
    "Removed previous managed skill copies from editor-specific skill roots when present."
    "Restart VS Code / OpenCode / Claude Code / dsh if the new files are not picked up immediately."
}
finally {
    if ($dshSkillsSource -and (Test-Path -LiteralPath $dshSkillsSource)) {
        Remove-Item -LiteralPath $dshSkillsSource -Recurse -Force
    }
    if ($generatedAssetsLockHeld) {
        Release-GeneratedAssetsLock -RepoRoot $repoRoot
    }
}
