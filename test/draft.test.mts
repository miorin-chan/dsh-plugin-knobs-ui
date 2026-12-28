import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement, type Ref } from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import {
  KNOBS_TEXTAREA_CLASS,
  KnobTextarea,
  useKnobTextDraft,
  type KnobTextDraft,
  type UseKnobTextDraftOptions,
} from '../dist/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

test('KnobTextarea applies base class, optional tall marker, and forwards ref', async () => {
  const seenRefs: unknown[] = []
  const node = { blur() {} }
  const setRef: Ref<HTMLTextAreaElement> = (el) => { seenRefs.push(el) }
  let view!: ReactTestRenderer
  await act(async () => {
    view = create(
      createElement(KnobTextarea, { tall: true, className: 'custom', ref: setRef, rows: 4 }),
      { createNodeMock: () => node },
    )
  })
  const props = view.root.findByType('textarea').props
  assert.equal(props.className, `${KNOBS_TEXTAREA_CLASS} custom`)
  assert.equal(props['data-knobs-tall'], '')
  assert.equal(props.rows, 4)
  assert.equal(seenRefs[0], node)
})

async function mountDraft(initial: UseKnobTextDraftOptions) {
  let latest!: KnobTextDraft<HTMLTextAreaElement>
  let blurs = 0
  const node = { blur() { blurs += 1 } }
  function Harness(props: UseKnobTextDraftOptions) {
    latest = useKnobTextDraft<HTMLTextAreaElement>(props)
    return createElement(KnobTextarea, { ...latest.fieldProps })
  }
  let view!: ReactTestRenderer
  await act(async () => {
    view = create(createElement(Harness, initial), { createNodeMock: () => node })
  })
  return {
    get: () => latest,
    getBlurs: () => blurs,
    update: (next: UseKnobTextDraftOptions) => act(async () => { view.update(createElement(Harness, next)) }),
    focus: () => act(async () => { latest.fieldProps.onFocus() }),
    blur: () => act(async () => { latest.fieldProps.onBlur() }),
    change: (value: string) => act(async () => {
      latest.fieldProps.onChange({ currentTarget: { value } } as never)
    }),
    key: async (key: string, extra: { metaKey?: boolean; ctrlKey?: boolean; isComposing?: boolean } = {}) => {
      let prevented = false
      await act(async () => {
        latest.fieldProps.onKeyDown({
          key,
          metaKey: extra.metaKey,
          ctrlKey: extra.ctrlKey,
          nativeEvent: { isComposing: extra.isComposing },
          currentTarget: { blur() { blurs += 1 } },
          preventDefault() { prevented = true },
        } as never)
      })
      return prevented
    },
  }
}

test('useKnobTextDraft syncs while unfocused, commits per mode, cancels on Escape, and avoids reset/blur races', async () => {
  const committed: string[] = []
  const canceled: number[] = []
  const changed: string[] = []
  const single = await mountDraft({
    value: 'alpha',
    resetValue: 'default',
    onCommit: (draft) => {
      committed.push(draft)
      return draft.trim()
    },
    onDraftChange: (next) => { changed.push(next) },
    onCancel: () => { canceled.push(1) },
  })

  // External value updates while unfocused.
  await single.update({
    value: 'beta',
    resetValue: 'default',
    onCommit: (draft) => { committed.push(draft); return draft.trim() },
    onDraftChange: (next) => { changed.push(next) },
    onCancel: () => { canceled.push(1) },
  })
  assert.equal(single.get().draft, 'beta')

  // Focused draft ignores external value changes until blur.
  await single.focus()
  await single.change('  gamma  ')
  await single.update({
    value: 'delta',
    resetValue: 'default',
    onCommit: (draft) => { committed.push(draft); return draft.trim() },
    onDraftChange: (next) => { changed.push(next) },
    onCancel: () => { canceled.push(1) },
  })
  assert.equal(single.get().draft, '  gamma  ')
  assert.deepEqual(changed, ['  gamma  '])

  // IME composing Enter does not commit; ordinary Enter commits and applies returned normalization.
  assert.equal(await single.key('Enter', { isComposing: true }), false)
  assert.deepEqual(committed, [])
  assert.equal(await single.key('Enter'), true)
  assert.deepEqual(committed, ['  gamma  '])
  assert.equal(single.get().draft, 'gamma')

  // Escape reverts to committed value, triggers onCancel, and suppresses the following blur commit.
  await single.change('discard-me')
  await single.key('Escape')
  assert.equal(single.get().draft, 'delta')
  assert.equal(canceled.length, 1)
  assert.equal(single.getBlurs(), 1)
  await single.blur()
  assert.deepEqual(committed, ['  gamma  '])

  // Companion reset button suppresses blur commit and sets draft to resetValue.
  await single.focus()
  await single.change('dirty')
  let pd = false
  single.get().preventBlurOnPointerDown({ preventDefault() { pd = true } })
  assert.equal(pd, true)
  await act(async () => { single.get().reset() })
  assert.equal(single.get().draft, 'default')
  assert.equal(canceled.length, 2)
  assert.equal(single.getBlurs(), 2)
  await single.blur()
  assert.deepEqual(committed, ['  gamma  '])

  // Multiline commits only on Meta/Ctrl+Enter, leaving plain Enter alone.
  const multiCalls: string[] = []
  const multi = await mountDraft({
    value: 'line1',
    multiline: true,
    onCommit: (draft) => { multiCalls.push(draft) },
  })
  await multi.focus()
  await multi.change('line1\nline2')
  assert.equal(await multi.key('Enter'), false)
  assert.deepEqual(multiCalls, [])
  assert.equal(await multi.key('Enter', { metaKey: true }), true)
  assert.deepEqual(multiCalls, ['line1\nline2'])
  await multi.change('line1\nline2\nline3')
  assert.equal(await multi.key('Enter', { ctrlKey: true }), true)
  assert.deepEqual(multiCalls, ['line1\nline2', 'line1\nline2\nline3'])
})

test('useKnobTextDraft keeps rejected drafts on blur, supports target-only events, and syncs external changes', async () => {
  const canceled: number[] = []
  let rejectWith: false | undefined = undefined
  const onCommit = (draft: string): boolean | undefined => {
    if (draft === 'good') return true
    return rejectWith
  }
  const onCancel = () => { canceled.push(1) }
  const makeProps = (value: string, resetValue?: string): UseKnobTextDraftOptions => ({
    value,
    ...(resetValue !== undefined ? { resetValue } : {}),
    onCommit,
    onCancel,
  })
  const view = await mountDraft(makeProps('alpha', 'fallback'))

  // onChange falls back to event.target when currentTarget is absent.
  await view.focus()
  await act(async () => {
    view.get().fieldProps.onChange({ target: { value: 'bad' } } as never)
  })
  assert.equal(view.get().draft, 'bad')

  // Returning undefined on commit keeps the rejected draft visible after blur.
  await view.blur()
  assert.equal(view.get().focused, false)
  assert.equal(view.get().draft, 'bad')

  // Pressing Escape restores value, triggers onCancel, and falls back to event.target.blur.
  await view.focus()
  let targetBlurs = 0
  await act(async () => {
    view.get().fieldProps.onKeyDown({
      key: 'Escape',
      nativeEvent: { isComposing: false },
      target: { blur() { targetBlurs += 1 } },
      preventDefault() {},
    } as never)
  })
  assert.equal(view.get().draft, 'alpha')
  assert.equal(canceled.length, 1)
  assert.equal(targetBlurs, 1)
  await view.blur()

  // Returning false also keeps the rejected draft visible on blur; reset() restores resetValue.
  rejectWith = false
  await view.focus()
  await view.change('still-bad')
  await view.blur()
  assert.equal(view.get().draft, 'still-bad')
  await act(async () => { view.get().reset() })
  assert.equal(view.get().draft, 'fallback')
  assert.equal(canceled.length, 2)

  // External value change while unfocused still syncs (including after resetValue differed from value).
  await view.update(makeProps('beta', 'fallback'))
  assert.equal(view.get().draft, 'beta')

  // Returning true marks current value synced so a subsequent external value change while unfocused syncs.
  await view.focus()
  await view.change('good')
  await view.key('Enter')
  assert.equal(view.get().draft, 'good')
  await view.blur()
  await view.update(makeProps('gamma', 'fallback'))
  assert.equal(view.get().draft, 'gamma')

  // External value change while focused applies on blur when the blurred draft is rejected.
  await view.focus()
  await view.change('bad-after-external')
  await view.update(makeProps('delta', 'fallback'))
  assert.equal(view.get().draft, 'bad-after-external')
  await view.blur()
  assert.equal(view.get().draft, 'delta')
})
