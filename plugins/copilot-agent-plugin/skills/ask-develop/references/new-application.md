# New application

Read this when starting a new application, tool, or service. It covers small existing apps and the choice of language.

## Existing apps

Many small focused apps are published by individual makers, often built with AI and often in Rust, Go, or TypeScript. Look for them next to the well-known products: code hosts by topic and recent activity, package registries, curated lists, and maker communities. The search budget and trust rules of the reuse check apply.

- Compare the top three on what they do, how they are built, and what is missing for this user. Use, contribute to, or fork one when that beats a new build; otherwise take the ideas and say what the new app does differently.
- Few stars and a young repository are no reason to reject. They do move the proof to the code: read the entry point and the risky paths (network, files, credentials, shell, update mechanism), check that tests and releases exist, and look for dead code, invented claims, and copied parts with an unclear license. Unknown authorship or AI use is not a verdict by itself.
- Do not run or install a small app's binary or build script just to look at it; read the source or watch a demo. Running it needs the user's approval and an isolated place.
- No license means no reuse of the code, ideas only.

## Language

Recommend a language before scaffolding, unless the user, the repository, or the platform already fixed it. Look at two or three candidates against:

| Criterion | Ask |
| --- | --- |
| Platform | Where does it run, and how is it shipped (single binary, browser, store, server, device)? |
| Libraries | Does a solid library exist for the hardest part? |
| Performance | What startup, memory, latency, or size does the use need? |
| Maintainer | What can the user read, debug, and build? What does their toolchain hold? |
| Agent fit | Compiler and tests that catch mistakes early, stable docs, fast feedback |
| Life span | Throwaway, personal tool, or something others depend on? |

Starting points, not answers: a CLI, desktop utility, or background tool shipped as one small binary suits Rust or Go; a browser app TypeScript; scripts, data, and ML Python; Windows and enterprise services C#; Apple and Android apps Swift and Kotlin; small devices C, C++, or Rust. A desktop app with a web interface can pair TypeScript with a small native core.

- A popular choice in similar apps is evidence of fit, not a reason alone. Popularity and speed do not outweigh a language the user cannot maintain unless the requirement demands it.
- Name the cost: build time, learning curve, binary size, hiring or sharing, missing libraries. Mark performance as unmeasured unless it was measured.
- Give one recommendation, the runner-up, and what would change the choice. The user decides before scaffolding. When nobody can answer, use the language the user or workspace already uses if it fits, and report it as an assumption.

**Done when** the user has a recommendation with a runner-up and reason, and existing apps were named with links or reported as not found or not checked.
