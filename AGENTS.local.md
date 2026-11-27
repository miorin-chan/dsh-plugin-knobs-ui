# AGENTS.local

Project rules for `@miorin/dsh-plugin-knobs-ui`.
This file supplements [AGENTS.md](AGENTS.md); read that file first.
Where the two conflict, this file wins.

## Scope

- This package is a build-time library for plugin detail page settings, not a DSH plugin.
  Keep it within the scope and invariants recorded in [DESIGN.md](DESIGN.md).
- The visual rules live in the workspace settings panel style guide (`tools/new-dsh-plugin/README.md`
  in `default-workspace`).
  Change the guide and this package in the same round of work.

## Project documentation

- `README.md` is for consumers and prefers English; `README.zh.md` is its Chinese version.
- [DESIGN.md](DESIGN.md) is the product design entry point, recording positioning,
  naming, distribution, invariants, and observable success criteria in Chinese.
  Read it before changing public behavior or layout contracts.
  Keep implementation status and observable criteria free of "implemented/passed" tags.
- `CHANGELOG.md` records changes for developers for each release.
  Keep progress, schedules, and debugging notes in task records.
  Before closing a task, update [DESIGN.md](DESIGN.md) with approved decisions and link back to it.

## Implementation

- Use TypeScript and keep `react` and `@deepseek-ai/*` external; never bundle them.
- Published type declarations must not leak `react` or `@deepseek-ai/*` ambient declarations to consumers.
- Maintain all eight locales (`en`, `zh`, `ja`, `de`, `es`, `fr`, `pt`, `ru`) together for built-in feedback text.

## Markdown

- From the workspace root, run `python3 -B tools/reflow/src md <path>` to format edited Markdown.
- Keep the generated `AGENTS.md` byte-for-byte identical to the shared template.
