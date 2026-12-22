# Interface design

This guide records the interfaces in the current source, not a separate design
system. Host themes and capabilities differ; [ARCHITECTURE.md](ARCHITECTURE.md#status-data-flow)
describes where their state comes from.

## CLI and terminal output

The Bash and PowerShell installers show a compact ASK banner only in interactive
contexts. They suppress it in CI, honor `NO_COLOR` and `TERM=dumb`, and use an
ASCII alternative when the terminal or locale calls for it. Keep scripted
output usable without a banner. Installer commands and options are in
[docs/hosts.md](docs/hosts.md).

The OpenCode TUI adds a sidebar with **ACTIVE SKILLS**, optional **PLAN GATES**,
and optional **PENDING** sections. A current skill is marked `●`, other
entries `○`; no active entry reads `No skill loaded`. Gate rows carry explicit
status text, and pending entries use `→`. Colors come from OpenCode's semantic
theme, rather than a fixed palette. The sidebar combines the router snapshot
with native session history for display; it does not select routes.

The Claude Code plan mod has a status line and a pane for the focused plan. It
uses framed cards with counts, a progress ring, expandable slices, a next item,
and the last recorded gate. SVG icons (glyphs in the terminal) tell done,
current, and unfinished apart by shape, not only color. It can open a plan in a
Markdown viewer, archive eligible inactive plans, and delete a listed plan after
a confirming press; `/ask-status` opens the pane.
Without mod support, use the `/status` text command. See
[host details](docs/hosts.md#claude-code) for the conditions and controls.

## Web status panel

The dsh web panel lives below the composer and uses host semantic color tokens.
It displays active skills and pending obligations with their load actions.
`●` marks the current entry and `○` the others; a snapshot without an active
entry reads `Not matched`. It renders nothing when the session has no `askKit`
projection. The panel subscribes to router-owned state and does not infer a
workflow or execute the displayed actions. Installation and the projection
contract are in [the panel README](plugins/dsh-panel-widget/README.md).

## When changing presentation

Preserve host-native themes and the text or glyph that conveys each state; do
not make color the only signal. Keep views scoped to the current session and
keep presentation separate from routing decisions. Distinguish a suggested
skill or pending gate from completed work, and do not imply that missing
evidence is a pass. Check the relevant component implementation and existing
host-specific checks before describing or changing a behavior.
