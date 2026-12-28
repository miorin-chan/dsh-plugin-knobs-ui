import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ReactElement } from 'react'
import {
  KNOBS_DANGER_CLASS,
  KNOBS_INPUT_GROUP_CLASS,
  KNOBS_LABELS,
  KNOBS_LINK_BUTTON_CLASS,
  KNOBS_LOCALES,
  KNOBS_PREVIEW_CLASS,
  KNOBS_TEXTAREA_CLASS,
  KnobItem,
  KnobRow,
  KnobsPanel,
  knobResetButtonProps,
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

function expand(node: Element): Element {
  if (typeof node.type === 'function') return expand((node.type as (props: unknown) => Element)(node.props))
  return node
}

function findClass(element: Element, className: string): Element | undefined {
  const resolved = expand(element)
  if (String(resolved.props.className ?? '').split(' ').includes(className)) return resolved
  return kids(resolved).map(child => findClass(child, className)).find(found => found !== undefined)
}

test('every locale carries every shared text', () => {
  const keys = Object.keys(KNOBS_LABELS.en).sort()
  assert.deepEqual(Object.keys(KNOBS_LABELS).sort(), [...KNOBS_LOCALES].sort())
  for (const locale of KNOBS_LOCALES) {
    assert.deepEqual(Object.keys(KNOBS_LABELS[locale]).sort(), keys, locale)
    for (const text of Object.values(KNOBS_LABELS[locale])) assert.notEqual(text.trim(), '', locale)
  }
})

test('plugin labels extend and override the shared text', () => {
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
  assert.ok(selectors.length > 20)
  for (const selector of selectors) assert.ok(selector.includes(scope), selector)
  assert.match(css, /\[data-dsh-aggregate-member\] \[data-knobs-scope="@miorin\/dsh-example"\] \.knobs-head:not\(\[data-knobs-keep-heading\]\)/)
  assert.match(css, /\[data-dsh-aggregate-member\] \[data-knobs-scope="@miorin\/dsh-example"\] \.knobs-row/)
  assert.match(css, /\[data-dsh-aggregate-member\] \[data-knobs-scope="@miorin\/dsh-example"\] \.knobs-control \[role='tablist'\] > button\[role='tab'\]/)
  assert.match(css, /@container \(max-width: 440px\)/)
  assert.match(css, /@container \(max-width: 520px\)/)
  assert.match(css, /\.knobs-link-button/)
  assert.match(css, /\.knobs-preview/)
  assert.match(css, /\.knobs-input-group/)
  assert.match(css, /\.knobs-below/)
  assert.match(css, /\.knobs-textarea/)
  assert.equal(knobsCss('@miorin/dsh-example'), css, 'identical scopes reuse the cached sheet')
  assert.notEqual(knobsCss('@miorin/dsh-other'), css)
})

test('a panel keeps equal space at both ends, except beside another panel or inside a list of members', () => {
  const css = knobsCss('pkg'), scope = '[data-knobs-scope="pkg"]'
  const order = [
    'padding-block: 12px 8px;',
    `${scope}:not(:has(> .knobs-head, > .knobs-note)) { padding-top: 8px; }`,
    `${scope}:is([data-knobs-scope] ~ *) { padding-top: 0; }`,
    `${scope}:has(~ [data-knobs-scope]) { padding-bottom: 0; }`,
    `[data-dsh-aggregate-member] ${scope} { padding-block: 0; }`,
  ].map(rule => css.indexOf(rule))
  assert.ok(order.every(index => index >= 0), String(order))
  // The last four are equally specific, so the later one wins.
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
})

test('scope selectors escape quotes and backslashes', () => {
  assert.equal(knobsScopeSelector('a"b\\c'), '[data-knobs-scope="a\\"b\\\\c"]')
})

test('panel renders scoped styles, heading, action, feedback, and trailing nodes', () => {
  const panel = KnobsPanel({
    scope: 'pkg',
    heading: 'Layout',
    headingAction: 'refresh',
    keepHeadingInAggregate: true,
    styles: '[data-knobs-scope="pkg"] .extra { color: red; }',
    feedback: { text: 'Panel error', tone: 'alert' },
    after: 'modal',
    'aria-label': 'x',
    children: 'rows',
  }) as Element
  assert.equal(panel.props['data-knobs-scope'], 'pkg')
  assert.equal(panel.props['aria-label'], 'x')
  assert.equal(panel.props.className, 'knobs-panel')
  const [style, head, list] = kids(panel)
  assert.equal(style?.type, 'style')
  assert.equal(style?.props.children, `${knobsCss('pkg')}\n[data-knobs-scope="pkg"] .extra { color: red; }`)
  assert.equal(head?.props['data-knobs-has-action'], '')
  assert.equal(head?.props['data-knobs-keep-heading'], '')
  assert.equal(findClass(head!, 'knobs-heading')?.props.children, 'Layout')
  assert.ok(String(list?.props.children).includes('rows') || kids(list!).length === 1)
  assert.equal(findClass(list!, 'knobs-feedback')?.props.role, 'alert')
  assert.equal(findClass(list!, 'knobs-feedback')?.props.children, 'Panel error')
  assert.equal((panel.props.children as unknown[]).at(-1), 'modal')

  const bare = KnobsPanel({ scope: 'pkg', className: 'extra' }) as Element
  assert.equal(bare.props.className, 'knobs-panel extra')
  assert.equal(findClass(bare, 'knobs-head'), undefined)
  assert.equal(findClass(bare, 'knobs-feedback'), undefined)
})

test('panel note sits between the heading and the list and outlives a hidden heading', () => {
  const panel = KnobsPanel({ scope: 'pkg', heading: 'Layout', note: KNOBS_LABELS.en.localOnly, children: 'rows' }) as Element
  assert.deepEqual(kids(panel).map(child => child.props.className), [undefined, 'knobs-head', 'knobs-note', 'knobs-list'])
  assert.equal(findClass(panel, 'knobs-note')?.props.children, KNOBS_LABELS.en.localOnly)

  const headless = KnobsPanel({ scope: 'pkg', note: 'note' }) as Element
  assert.deepEqual(kids(headless).map(child => child.props.className), [undefined, 'knobs-note', 'knobs-list'])
  assert.equal(findClass(KnobsPanel({ scope: 'pkg', heading: 'Layout' }) as Element, 'knobs-note'), undefined)

  const css = knobsCss('pkg')
  assert.match(css, /\[data-dsh-aggregate-member\] \[data-knobs-scope="pkg"\] \.knobs-head:not\(\[data-knobs-keep-heading\]\) \+ \.knobs-note \{ margin-top: 0; \}/)
  assert.doesNotMatch(css, /\.knobs-note[^{}]*\{[^}]*display: none/)
})

test('item wraps custom rows with knobs-item class', () => {
  const item = KnobItem({ className: 'custom', 'data-x': '1', children: 'body' }) as Element
  assert.equal(item.props.className, 'knobs-item custom')
  assert.equal(item.props['data-x'], '1')
  assert.equal(item.props.children, 'body')
})

test('row wires title, control, alignment, extra copy, and feedback', () => {
  const toggle = () => {}
  const row = KnobRow({
    icon: 'i',
    title: 'Watch mode',
    onTitleClick: toggle,
    indicator: 'dot',
    description: 'hint',
    descriptionId: 'd1',
    extraCopy: 'preview',
    control: 'switch',
    feedback: { id: 'f1', text: 'Saving…' },
    align: 'start',
    wrap: 'wide',
    'aria-busy': true,
  }) as Element
  assert.ok(findClass(row, 'knobs-item'))
  const inner = findClass(row, 'knobs-row')!
  assert.equal(inner.props['data-knobs-align'], 'start')
  assert.equal(inner.props['data-knobs-wrap'], 'wide')
  assert.equal(inner.props['aria-busy'], true)
  assert.equal(findClass(row, 'knobs-icon')?.props['aria-hidden'], 'true')
  const title = findClass(row, 'knobs-title')!
  assert.equal(title.props.onClick, toggle)
  assert.equal(title.props['data-knobs-toggle'], '')
  assert.deepEqual(kids(findClass(row, 'knobs-title-line')!).length, 1, 'text indicator is not an element')
  assert.equal(findClass(row, 'knobs-desc')?.props.id, 'd1')
  assert.ok((findClass(row, 'knobs-copy')!.props.children as unknown[]).includes('preview'))
  assert.equal(findClass(row, 'knobs-control')?.props['aria-describedby'], 'f1')
  const feedback = findClass(row, 'knobs-feedback')!
  assert.equal(feedback.props.id, 'f1')
  assert.equal(feedback.props.role, 'status')
})

test('row defaults stay minimal and class constants match css', () => {
  const row = KnobRow({ title: 'Default tab', titleFor: 'tab' }) as Element
  const inner = findClass(row, 'knobs-row')!
  assert.equal(inner.props['data-knobs-align'], undefined)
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

  assert.deepEqual([
    KNOBS_DANGER_CLASS,
    KNOBS_LINK_BUTTON_CLASS,
    KNOBS_PREVIEW_CLASS,
    KNOBS_INPUT_GROUP_CLASS,
    KNOBS_TEXTAREA_CLASS,
  ], [
    'knobs-danger',
    'knobs-link-button',
    'knobs-preview',
    'knobs-input-group',
    'knobs-textarea',
  ])
})

test('an icon-only reset button keeps its label as tooltip and names the setting for assistive technology', () => {
  const plain = knobResetButtonProps('Restore default shortcuts')
  assert.equal(plain.title, 'Restore default shortcuts')
  assert.equal(plain['aria-label'], 'Restore default shortcuts')

  const shared = knobResetButtonProps('Reset', 'Idle timeout')
  assert.equal(shared.title, 'Reset')
  assert.equal(shared['aria-label'], 'Reset · Idle timeout')
  assert.ok(knobsCss('@miorin/dsh-example').includes(` .${shared.className} svg {`), 'the stylesheet sizes the icon')
})

test('row below slot defaults align to start and renders before feedback', () => {
  const belowRow = KnobRow({
    title: 'Prompt',
    below: 'editor',
    feedback: { id: 'f1', text: 'hint' },
  }) as Element
  const inner = findClass(belowRow, 'knobs-row')!
  assert.equal(inner.props['data-knobs-align'], 'start')
  const itemKids = kids(belowRow)
  assert.deepEqual(
    itemKids.map(child => child.props.className),
    ['knobs-row', 'knobs-below', 'knobs-feedback'],
  )
  assert.equal(itemKids[1]?.props.children, 'editor')

  const centered = KnobRow({ title: 'Prompt', align: 'center', below: 'editor' }) as Element
  assert.equal(findClass(centered, 'knobs-row')?.props['data-knobs-align'], undefined)
})
