# Changelog

All notable changes to this project will be documented in this file.

## 0.1.6 — 2026-12-29

- Added `softAttachStorageDomain` and a serial write queue to the host subpath.
- Synced the unified package build template and common `.gitignore` rules.

## 0.1.5 — 2026-12-28

- Added settings form bindings, host schema helpers and numeric drafts that preserve invalid input on blur
  and support custom reset behavior.

- Added `KnobRow` `below` slot (defaulting row alignment to `start`),
  `KnobTextarea` / `KNOBS_TEXTAREA_CLASS` (styled to match native `Input`, with optional `tall` height),
  and `useKnobTextDraft` for single-line and multi-line text drafts with reset-vs-blur race prevention.
- Added `knobResetButtonProps` for icon-only reset buttons with one size, tooltip, and accessible name.
  It replaces `KNOBS_RESET_BUTTON_CLASS`, which is no longer exported.

## 0.1.4 — 2026-12-26

- Added `KnobTriSwitch` and `knobTriSwitchCss`: a switch with the positions off, partly on,
  and on for a row that stands for a group of switches, with drag, click, keyboard, and pending behavior.

## 0.1.3 — 2026-12-22

- Added `note` to `KnobsPanel`: a quiet line under the heading that stays visible
  when a surrounding list hides the heading.
- Added the shared `localOnly` text in eight languages for settings kept in browser storage,
  and the `KnobsLabelKey` type.

## 0.1.2

- Added space above and below a panel on the plugin detail page.
  Both ends now keep 12 px of their own.
  Stacked panels and panels inside `[data-dsh-aggregate-member]` leave their distance to the surrounding layout.
- Panels inside `[data-dsh-aggregate-member]` now use smaller text and controls, tighter rows,
  and no dividers or row icons.

## 0.1.1

- Widened the `react` peer range to `^18.3.0 || ^19.0.0` so consumers on React 19 install without `--legacy-peer-deps`.

## 0.1.0

- Added `KnobsPanel`, `KnobRow`, and `KnobItem` with consumer-scoped `<style>` sheets (`data-knobs-scope`),
  aggregate-bundle heading suppression (`[data-dsh-aggregate-member]`), optional heading actions,
  narrow-container wrapping (`compact` 440 px / `wide` 520 px), and inline row/panel feedback.
- Added `useKnobSave`, `knobsFeedbackKey`, `knobsFeedbackTone`, and eight-locale feedback copy (`KNOBS_LABELS`,
  `withKnobsLabels` covering `en`, `zh`, `ja`, `de`, `es`, `fr`, `pt`, `ru`).
- Added style-guide helper classes: `KNOBS_DANGER_CLASS`, `KNOBS_LINK_BUTTON_CLASS`, `KNOBS_PREVIEW_CLASS`,
  `KNOBS_INPUT_GROUP_CLASS`, and `KNOBS_RESET_BUTTON_CLASS`.
