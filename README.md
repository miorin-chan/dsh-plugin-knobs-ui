# @miorin/dsh-plugin-knobs-ui

Shared React building blocks for the fine-grained settings ("knobs") that DeepSeek Harness plugins draw
on their plugin detail pages.

The name says what the package is not: it is not the native DSH settings interface,
and it covers small adjustments such as modes, visibility, and thresholds.
It supplies the layout from the workspace settings panel style guide; plugins place native DSH controls in its slots.
See [DESIGN.md](DESIGN.md) for scope, distribution, and invariants.

**Status:** not yet published to npm.
Workspace plugins reference it as `link:../../packages/dsh-plugin-knobs-ui`.

## Usage

List the package in `devDependencies`; the plugin build inlines it while `react` stays external.

```tsx
import { SegmentedControl, StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import { KnobRow, KnobsPanel, knobsFeedbackKey, knobsFeedbackTone, useKnobSave } from '@miorin/dsh-plugin-knobs-ui'

function ModeSetting({ view, t, form }) {
  const save = useKnobSave(form.saveMode)
  const id = useId()
  if (view !== 'page') return null
  const feedback = knobsFeedbackKey({ status: form.status, writable: form.writable,
    saving: save.pending !== undefined, failed: save.failed })
  return (
    <KnobsPanel scope="@miorin/dsh-example" heading={t('sectionTitle')}>
      <KnobRow
        wrap="wide"
        title={t('mode')}
        indicator={save.pending !== undefined && <StateDot state="ongoing" size={12} />}
        description={t('modeHint')}
        feedback={feedback && { id: `${id}-status`, text: t(feedback), tone: knobsFeedbackTone(feedback) }}
        control={<SegmentedControl id={id} value={save.pending ?? form.mode} options={options} label={t('mode')}
          onChange={next => { void save.commit(next) }} />}
      />
    </KnobsPanel>
  )
}
```

| Export | Purpose |
| --- | --- |
| `KnobsPanel` | Root with styles scoped to `scope`, an optional heading hidden inside aggregate bundles, and the row list. |
| `KnobRow` | Icon, title, indicator, description, control column, and one inline feedback line. |
| `useKnobSave` | Optimistic value, failure flag, and a single in-flight save. |
| `knobsFeedbackKey`, `knobsFeedbackTone` | Which feedback line to show and how assistive technology announces it. |
| `KNOBS_LABELS`, `withKnobsLabels` | Feedback text in `en zh ja de es fr pt ru`, merged into a plugin's label tables. |
| `KNOBS_DANGER_CLASS` | Class for a native outline `Button` that performs a destructive action. |

## Development

```sh
pnpm install --frozen-lockfile
npm run check
```

See [README.zh.md](README.zh.md) for the Chinese overview.
