# @miorin/dsh-plugin-knobs-ui

Shared React building blocks for the fine-grained settings ("knobs") that DeepSeek Harness plugins draw
on their plugin detail pages.

The name says what the package is not: it is not the native DSH settings interface,
and it covers small adjustments such as modes, visibility, and thresholds.
It supplies the layout from the workspace settings panel style guide; plugins place native DSH controls in its slots.
It also has a three-position switch for a row that stands for a group of switches, which DSH does not offer.
See [DESIGN.md](DESIGN.md) for scope, distribution, and invariants.

## Installation

Install as a build-time dependency; the plugin build inlines it while keeping `react` and `@deepseek-ai/*` external.

```sh
pnpm add -D @miorin/dsh-plugin-knobs-ui
```

```sh
npm install --save-dev @miorin/dsh-plugin-knobs-ui
```

## Usage

```tsx
import { SegmentedControl, StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import { KnobRow, KnobsPanel, knobsFeedbackKey, knobsFeedbackTone, useKnobSave } from '@miorin/dsh-plugin-knobs-ui'

function ModeSetting({ view, t, form }) {
  const save = useKnobSave(form.saveMode)
  const id = useId()
  if (view !== 'page') return null
  const feedback = knobsFeedbackKey({
    status: form.status,
    writable: form.writable,
    saving: save.pending !== undefined,
    failed: save.failed,
  })
  return (
    <KnobsPanel scope="@miorin/dsh-example" heading={t('sectionTitle')}>
      <KnobRow
        wrap="wide"
        title={t('mode')}
        indicator={save.pending !== undefined && <StateDot state="ongoing" size={12} />}
        description={t('modeHint')}
        feedback={feedback && { id: `${id}-status`, text: t(feedback), tone: knobsFeedbackTone(feedback) }}
        control={
          <SegmentedControl
            id={id}
            value={save.pending ?? form.mode}
            options={options}
            label={t('mode')}
            onChange={next => { void save.commit(next) }}
          />
        }
      />
    </KnobsPanel>
  )
}
```

| Export | Purpose |
| --- | --- |
| `KnobsPanel` | Root with scoped `<style>` (`scope` + optional `styles`), heading (`headingAction`, `keepHeadingInAggregate`), `note` under it, row list, `feedback`, and `after` (such as a portaled `Modal`). |
| `KnobRow` | Icon, title, indicator, description, `extraCopy`, control column, `align` (defaults to `start` when `below` is set), full-width `below` slot, `wrap` (`compact` / `wide`), and inline `feedback`. |
| `KnobTextarea`, `KNOBS_TEXTAREA_CLASS` | Multi-line `<textarea>` styled to match native DSH `Input` borders, focus ring, invalid state, and coarse-pointer sizing (`tall` sets a 132 px minimum height). |
| `useKnobConfigForm` | Subscribes to a `ConfigForm` (or structural stand-in) through `useSyncExternalStore`, returning `status`, `writable`, `canEdit`, `revision`, `rawValue`, and normalized `value`. |
| `useKnobField` | Combines `useKnobSave`, editability guards, `equals` deduplication, feedback key selection, and `rowFeedback(t, id?)` for one knob row. |
| `useKnobNumberDraft` | Builds numeric draft editing on `useKnobTextDraft<HTMLInputElement>` with live validity, normalized commit, `Escape` revert, external value clearing, `cancel()`, and reset-to-default handling (with optional `onResetValue`). |
| `useKnobTextDraft` | Draft text state that syncs external `value` changes while unfocused, keeps rejected drafts visible on blur, commits on `Enter` (or `Meta`/`Ctrl`+`Enter` for multi-line), reverts on `Escape`, and prevents reset-vs-blur races. |
| `KnobItem` | Item wrapper inside `KnobsPanel` so custom rows share dividers and edge padding. |
| `useKnobSave` | Optimistic value, failure flag, and a single in-flight save. |
| `knobsFeedbackKey`, `knobsFeedbackTone` | Which feedback line to show and how assistive technology announces it. |
| `KNOBS_LABELS`, `KNOBS_LOCALES`, `withKnobsLabels` | Feedback text and the `localOnly` panel note in `en zh ja de es fr pt ru`, merged into a plugin's label tables. |
| `KNOBS_DANGER_CLASS`, `KNOBS_LINK_BUTTON_CLASS` | Outline danger `Button` overrides and button-styled external `<a>` link. |
| `KNOBS_PREVIEW_CLASS`, `KNOBS_INPUT_GROUP_CLASS` | Secondary live preview line, and single-line `Input` + reset `Button` wrapper. |
| `knobResetButtonProps` | Props that turn a native `Button` into the icon-only reset button: 32 × 32 with a 14 px icon, and `label` (plus an optional `subject`) as tooltip and accessible name. |
| `knobsCss`, `knobsScopeSelector` | Underlying scoped stylesheet builder and escaped scope attribute selector. |
| `KnobTriSwitch`, `knobTriSwitchCss` | Switch with the positions off, partly on, and on, and its stylesheet. Works outside `KnobsPanel` too. |

When the settings live in browser storage, pass `note={t('localOnly')}` to `KnobsPanel`,
so readers know that other browsers and devices keep their own values.

### Reset buttons

Spread `knobResetButtonProps` on a native `Button` and pass the native refresh icon:

```tsx
<Button
  {...knobResetButtonProps(t('reset'), t('idleTimeout'))}
  icon={<IconRefreshOutlineRegular />}
  disabled={!number.canReset}
  onPointerDown={number.preventBlurOnPointerDown}
  onClick={number.resetToDefault}
/>
```

See [DESIGN.md](DESIGN.md#重置按钮) for the cases that keep a text label.

### Host helpers (`@miorin/dsh-plugin-knobs-ui/host`)

Import host-side helpers from `@miorin/dsh-plugin-knobs-ui/host`; this subpath contains no `react`,
`@deepseek-ai/*`, or `zod` imports.

| Export | Purpose |
| --- | --- |
| `disableAutoSettingsForm(ctx, label?)` | Injects `settings` and calls `scope.settings.configure({ auto: false }, ctx.fiber)` inside an effect. |
| `readVolatile(field, fallback)` | Reads `field.get()` on volatile wrappers (or accepts plain values), returning `fallback` for `undefined`. |
| `defineZodLikeSchema(parseOrOptions)` | Builds `{ parse, safeParse }` (with optional non-throwing `guard` and `message`) typed as `TTarget` without importing `zod`. |
| `createSerialWriteQueue(onError?)` | Serializes async write tasks in order; reports failures to `onError` (or rejects that task's promise when omitted) without stalling later tasks, and exposes `flush()`. |
| `softAttachStorageDomain(ctx, options)` | Attaches synchronously via `ctx.get('storageDomain')` or defers via `ctx.inject(['storageDomain'], ...)`, handles mid-attach `dispose()` races, and returns an idempotent `dispose()`. |

### Three-position switch

`KnobTriSwitch` shows `state` (`off`, `mixed`, or `on`) and reports the end a user chooses through `onTarget`.
Mount `knobTriSwitchCss(scope)` once near the switches, or pass it to the `styles` of a `KnobsPanel`.

```tsx
<style>{knobTriSwitchCss('@miorin/dsh-example')}</style>
<KnobTriSwitch
  scope="@miorin/dsh-example"
  state={group.state}
  label={group.title}
  describedBy={statusId}
  disabled={!writable}
  pendingTarget={request?.target}
  onTarget={target => { void setGroup(target) }}
/>
```

- `pendingTarget` holds the switch at the requested end while a change is in flight.
  It ignores input but keeps keyboard focus.
- `onDragEnd` passes the event time until which a pointer click still belongs to the drag.
  Use it when the switch sits inside a clickable element such as `<summary>`, or is replaced after a change.
- `autoFocus` moves focus to the switch when it replaces another control.

## Development

```sh
pnpm install --frozen-lockfile
npm run check
```

See [README.zh.md](README.zh.md) for the Chinese overview.
