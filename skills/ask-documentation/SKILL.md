---
name: ask-documentation
disable-model-invocation: true
description: "Documentation: Reorganizes repository documentation around verified sources. Use when migrating or consolidating project-wide docs."
execution_tier: standard
triggers:
  - documentation migration
  - consolidate repository documentation
  - reorganize repository documentation
  - reorganize the documentation
  - documentatie herstructureren
  - documentatie migreren
  - herorden de documentatie
---

# Repository Documentation Migration

Organize a repository's guidance without losing project knowledge or changing behavior. Treat existing instructions, generated files, release history, legal and security policies, and executable examples as potential interfaces, not disposable prose.

## 1. Inventory and verify

- Inspect the repository's existing instructions first. Inventory tracked and relevant untracked documentation, scoped agent instructions, configuration, source, tests, build and deployment entry points, generated output, and links. Exclude dependencies, secrets and transient artifacts; never read or reproduce secret values.
- Identify each document's audience, unique content, authoritative owner, consumers and links. Check facts and commands against actual files and code; distinguish implemented controls from proposed rules, and mark anything unverifiable.
- Identify map-specific instructions only where a directory has distinct tools or rules. Check which supported agent hosts actually load scoped instructions; never weaken instructions for hosts that do not.
- Done when the inventory covers all relevant documentation and records generated or machine-consumed files, unique knowledge and unresolved claims.

## 2. Propose and wait

- Present a short migration plan naming files to create, change, merge or remove, plus proposed scoped `AGENTS.md` files and reasons. State how unique content, links, generated files and host compatibility will be preserved.
- Use these root roles unless the user chooses otherwise:
  - `README.md`: human overview, stack, installation, environment variable names without values, startup and documentation index.
  - `AGENTS.md`: repository-wide commands, conventions, workflow, when to read architecture, design and security before coding, and a scoped-instruction index.
  - `ARCHITECTURE.md`: directory map, components, data flows, integrations, boundaries and invariants.
  - `DESIGN.md`: verified UI patterns, tokens, states and accessibility; for a non-UI project, describe API or CLI output conventions instead.
  - `SECURITY.md`: secrets, trust boundaries, applicable access control and protections, reporting, and hard prohibitions for agents. Say when a control is not applicable or is unverified rather than inventing one.
- Keep each rule or explanation in one authoritative location and link to it elsewhere. Preserve specialized instructions, history, policies and deep reference material when their separate purpose warrants it; do not assume all Markdown should be merged.
- Obtain explicit user approval before creating, moving, deleting or overwriting any file, including the skill itself if it is being created as part of the task. If approval is declined or absent, stop. A materially different deletion or migration needs renewed approval.
- Done when the user has approved the concrete plan, or the task has stopped without changes.

## 3. Migrate

- Edit the approved sources, preserve unique decisions and exceptions, update inbound links and regenerate outputs using the repository's existing process. Never hand-edit generated files. Do not copy secret values or weaken security or agent rules.
- Add a scoped `AGENTS.md` only for documented local differences, under 60 lines, without repeating root instructions. Preserve applicable rules for hosts without scoped discovery.
- Verify every surviving claim against its source; preserve separate documents where collapsing them would break consumers or bury essential reference material.
- Done when every approved change is applied and every unique instruction or decision is retained in an authoritative location.

## 4. Validate and hand off

- Check changed links, referenced paths, executable examples, generated-output consistency, and repository-specific documentation or integration checks. Run risk-appropriate review and report any unavailable proof or unsupported claims.
- Summarize changed locations, retained specialized documents, checks and limitations. Do not claim a security control or working command without evidence.
- Done when each changed document and affected consumer has been checked or a specific limitation is reported.
