import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ReactElement } from 'react'
import {
  KNOBS_LABELS,
  KNOBS_LOCALES,
  KnobRow,
  KnobsPanel,
  knobsCss,
  knobsFeedbackKey,
  knobsFeedbackTone,
  knobsScopeSelector,
  withKnobsLabels,
} from '../dist/index.js'

type Element = ReactElement<Record<string, unknown>>

/** Children of an element as an array, without holes left by conditional rendering. */
function kids(element: Element): Element[] {
  const children = element.props.children
  return (Array.isArray(children) ? children : [children]).filter(
    (child): child is Element => typeof child === 'object' && child !== null && child !== false,
  )
}

function findClass(element: Element, className: string): Element | undefined {
  if (String(element.props.className ?? '').split(' ').includes(className)) return element
  return kids(element).map(child => findClass(child, className)).find(found => found !== undefined)
}

test('every locale carries every feedback line', () => {
  const keys = Object.keys(KNOBS_LABELS.en).sort()
  assert.deepEqual(Object.keys(KNOBS_LABELS).sort(), [...KNOBS_LOCALES].sort())
  for (const locale of KNOBS_LOCALES) {
    assert.deepEqual(Object.keys(KNOBS_LABELS[locale]).sort(), keys, locale)
    for (const text of Object.values(KNOBS_LABELS[locale])) assert.notEqual(text.trim(), '', locale)
  }
})

test('plugin labels extend and override the feedback text', () => {
  const own = Object.fromEntries(KNOBS_LOCALES.map(locale => [locale, { mode: `mode-${locale}` }])) as
    Record<(typeof KNOBS_LOCALES)[number], { mode: string, saving?: string }>
  own.zh = { mode: '模式', saving: '写入中…' }
  const merged = withKnobsLabels(own)
  assert.equal(merged.en.mode, 'mode-en')
  assert.equal(merged.en.saving, KNOBS_LABELS.en.saving)
  assert.equal(merged.zh.saving, '写入中…')
  assert.equal(merged.zh.readOnly, KNOBS_LABELS.zh.readOnly)
})

test('feedback precedence: saving, failure, loading, unavailable, read-only, silence', () => {
  const ready = { status: 'ready', writable: true, saving: false, failed: false } as const
  assert.equal(knobsFeedbackKey(ready), undefined)
  assert.equal(knobsFeedbackKey({ ...ready, writable: false }), 'readOnly')
  assert.equal(knobsFeedbackKey({ ...ready, status: 'unavailable', writable: false }), 'unavailable')
  assert.equal(knobsFeedbackKey({ ...ready, status: 'loading', writable: false }), 'loading')
  assert.equal(knobsFeedbackKey({ ...ready, status: 'loading', failed: true }), 'saveFailed')
  assert.equal(knobsFeedbackKey({ ...ready, failed: true, saving: true }), 'saving')
  assert.equal(knobsFeedbackTone('saveFailed'), 'alert')
  assert.equal(knobsFeedbackTone('saving'), 'status')
})

test('every rule is confined to the consumer scope', () => {
  const css = knobsCss('@miorin/dsh-example')
  const scope = knobsScopeSelector('@miorin/dsh-example')
  const preludes = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/([{};])/)
    .reduce<{ readonly text: string, readonly found: readonly string[] }>(
      ({ text, found }, token) => token === '{' ? { text: '', found: [...found, text.trim()] }
        : token === '}' || token === ';' ? { text: '', found }
        : { text: text + token, found },
      { text: '', found: [] },
    ).found
  const selectors = preludes
    .filter(prelude => !prelude.startsWith('@'))
    .flatMap(prelude => prelude.split(/,(?![^(]*\))/))
    .map(selector => selector.trim())
  assert.ok(selectors.length > 10)
  for (const selector of selectors) assert.ok(selector.includes(scope), selector)
  assert.match(css, /\[data-dsh-aggregate-member\] \[data-knobs-scope="@miorin\/dsh-example"\] \.knobs-head/)
  assert.match(css, /@container \(max-width: 440px\)/)
  assert.match(css, /@container \(max-width: 520px\)/)
  assert.equal(knobsCss('@miorin/dsh-example'), css, 'identical scopes reuse the cached sheet')
  assert.notEqual(knobsCss('@miorin/dsh-other'), css)
})

test('scope selectors escape quotes and backslashes', () => {
  assert.equal(knobsScopeSelector('a"b\\c'), '[data-knobs-scope="a\\"b\\\\c"]')
})

test('panel renders scoped styles, heading, and list', () => {
  const panel = KnobsPanel({ scope: 'pkg', heading: 'Layout', 'aria-label': 'x', children: 'rows' }) as Element
  assert.equal(panel.props['data-knobs-scope'], 'pkg')
  assert.equal(panel.props['aria-label'], 'x')
  assert.equal(panel.props.className, 'knobs-panel')
  const [style, head, list] = kids(panel)
  assert.equal(style?.type, 'style')
  assert.equal(style?.props.children, knobsCss('pkg'))
  assert.equal(findClass(head!, 'knobs-heading')?.props.children, 'Layout')
  assert.equal(list?.props.children, 'rows')

  const bare = KnobsPanel({ scope: 'pkg', className: 'extra' }) as Element
  assert.equal(bare.props.className, 'knobs-panel extra')
  assert.equal(findClass(bare, 'knobs-head'), undefined)
})

test('row wires title, control, and feedback', () => {
  const toggle = () => {}
  const row = KnobRow({
    icon: 'i',
    title: 'Watch mode',
    onTitleClick: toggle,
    indicator: 'dot',
    description: 'hint',
    descriptionId: 'd1',
    control: 'switch',
    feedback: { id: 'f1', text: 'Saving…' },
    wrap: 'wide',
    'aria-busy': true,
  }) as Element
  const inner = findClass(row, 'knobs-row')!
  assert.equal(inner.props['data-knobs-wrap'], 'wide')
  assert.equal(inner.props['aria-busy'], true)
  assert.equal(findClass(row, 'knobs-icon')?.props['aria-hidden'], 'true')
  const title = findClass(row, 'knobs-title')!
  assert.equal(title.props.onClick, toggle)
  assert.equal(title.props['data-knobs-toggle'], '')
  assert.deepEqual(kids(findClass(row, 'knobs-title-line')!).length, 1, 'text indicator is not an element')
  assert.equal(findClass(row, 'knobs-desc')?.props.id, 'd1')
  assert.equal(findClass(row, 'knobs-control')?.props['aria-describedby'], 'f1')
  const feedback = findClass(row, 'knobs-feedback')!
  assert.equal(feedback.props.id, 'f1')
  assert.equal(feedback.props.role, 'status')
})

test('row defaults stay minimal', () => {
  const row = KnobRow({ title: 'Default tab', titleFor: 'tab' }) as Element
  const inner = findClass(row, 'knobs-row')!
  assert.equal(inner.props['data-knobs-wrap'], undefined)
  assert.equal(findClass(row, 'knobs-icon'), undefined)
  assert.equal(findClass(row, 'knobs-desc'), undefined)
  assert.equal(findClass(row, 'knobs-control'), undefined)
  assert.equal(findClass(row, 'knobs-feedback'), undefined)
  const title = findClass(row, 'knobs-title')!
  assert.equal(title.type, 'label')
  assert.equal(title.props.htmlFor, 'tab')
  assert.equal(findClass(row, 'knobs-title-line'), undefined, 'a row without indicator lets the title span the column')
  assert.equal(findClass(findClass(row, 'knobs-copy')!, 'knobs-title'), title)

  const quiet = KnobRow({ title: 't', indicator: false }) as Element
  assert.ok(findClass(quiet, 'knobs-title-line'), 'an idle indicator keeps the shared title line')

  const alert = KnobRow({ title: 't', feedback: { id: 'e', text: 'x', tone: 'alert' } }) as Element
  assert.equal(findClass(alert, 'knobs-feedback')?.props.role, 'alert')
})
