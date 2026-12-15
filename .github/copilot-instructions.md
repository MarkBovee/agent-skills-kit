# Agent Skills Kit for GitHub Copilot

ASK supplies portable workflow skills. Copilot loads them from the plugin's `com.github.copilot/skills` or a personal `~/.copilot/skills` install.

- Select the best matching ASK skill from the skill catalog before substantial work; load its `SKILL.md` and use `ask-develop` only as default. A separate router plugin is not required.
- Large, exhaustive, compatibility-sensitive, or release-sensitive work: load `intake`, write a plan, classify must/should/could, and complete plan-check.
- Delegate independent research, validation, review, and audit. Never self-declare release readiness; require independent evidence.
- Meaningful code change: load `code-review`; skip only obvious, low-risk edits. Capture reusable workflow gaps with `write-skill`.
- Code edits need one concise intent comment above each function unless local convention overrides.
- Keep always-on guidance compact; read reusable procedure from the router-selected skill file.

## Host-neutral discovery

1. Use the discovered skill location or the installed file index below, not a path assumed to exist in the current repository.
2. Select first, then load the most specific matching `SKILL.md`. Use `ask-develop` only without a specific match.
3. Add implied companions only: `design` → `design-review`; run `verification` before risk-required review or audit gates; use `research` for bounded facts, `deep-research` for autonomous multi-source work.
4. Copilot skills support automatic selection and slash commands. Resolve bundled resources relative to the loaded skill directory, never the workspace.
5. Workflow evidence markers belong in tool or subagent results; never include them in final user-facing responses.

## Coding standards

`ask-code-review` enforces these hard review rules:

- Intent comment above every function, method, handler, and utility.
- DRY: refactor 3+ duplications.
- Meaningful names; avoid generic `data`, `result`, `code`, `updated`.
- Named data shapes over loose payloads.
- Language rules: const over let, ===, Python type hints, shell pipefail.

Apply the current project's coding standards; the ASK review skill checks the hard rules above.

## Installed skills

- ask-agent-workflows: Agent Workflows: Coordinates subagents and parallel work, handoffs, and release chores (version bump, changelog, tag). Use when delegating or releasing.
- ask-code-review: Code Review: Reviews a meaningful diff for requirement gaps, regressions, and risky design. Use when a diff is ready and fresh eyes are needed before handoff.
- ask-debugging: Debugging: Finds root causes of bugs, failing tests, crashes, wrong results, and broken builds. Use when something fails or a first fix did not work.
- ask-deep-research: Deep Research: Runs autonomous multi-source investigation with contradiction analysis and a cited handoff. Use for complex technical questions.
- ask-design: Design: Designs, redesigns, polishes, and implements UI/UX for web or mobile, landing pages, dashboards, flows, and visual systems. Use for any interface work.
- ask-design-review: Design Review: Reviews an existing design, UI, or page copy for an AI-generated look and quality issues. Use when asked if it looks AI-made or before shipping.
- ask-develop: Develop: Drives normal implementation work in small, validated iterations. Use to add, fix, refactor, or build a feature when no more specific ASK skill fits.
- ask-documentation: Documentation: Reorganizes repository documentation around verified sources. Use when migrating or consolidating project-wide docs.
- ask-gh-inbox: GitHub Inbox: Triages issues, discussions, PRs and releases. Use when checking the GitHub inbox or catching up on repo activity.
- ask-handoff: Handoff: Writes a short brief so a fresh agent can continue the work. Use when pausing, switching agents or sessions, or when context is nearly full.
- ask-improve: Improve: Audits a codebase (correctness, security, performance, tech debt), plans and runs fixes, or does a focused refactor. Use for audits and cleanups.
- ask-intake: Intake: Grills fuzzy ideas into decisions, scopes the work, and plans multi-file changes. Use when scope is unclear or a plan needs stress-testing.
- ask-observability: Observability: Adds or improves logging, metrics, tracing, and alerting. Use when telemetry cannot explain a production issue.
- ask-pixel-art: Pixel Art: Draws sprites, animations, effects and 2.5D scenes in code, from a reference image or from scratch. Use for pixel art, sprites, GIFs or cutaways.
- ask-research: Research: Does bounded fact-finding across the repository, docs, code, or external sources. Use when a question needs evidence before an answer or decision.
- ask-session-review: Session Review: Reflects on skill usage and gaps and files GitHub issues from bugs, findings, or follow-ups. Use after completing work.
- ask-summary: Summary: Explains what changed and what is proven, walks through code, or re-pitches unclear output. Use when work is done or the user asks what changed.
- ask-text-writing: Text Writing: Writes emails, posts, articles, bios, READMEs, and docs that sound human and avoid AI writing patterns. Use when drafting or rewriting prose.
- ask-verification: Verification: Proves work is fixed or ready and cleans up changed repos. Use before claiming something works or handing off.
- ask-write-skill: Write Skill: Creates and revises skills and guardrails from reusable workflow gaps. Use when making a skill or when agent behavior exposes a routing gap.
