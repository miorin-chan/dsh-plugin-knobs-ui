import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { KnobTriSwitch, knobTriSwitchCss, type KnobTriSwitchProps, type KnobTriSwitchState } from '../dist/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

/** A 52px switch whose left edge sits at 100, so its middle is at 126. */
const currentTarget = { getBoundingClientRect: () => ({ left: 100, width: 52 }) }

type Handler = 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture'
  | 'onClick' | 'onKeyDown'

async function mount(state: KnobTriSwitchState, extra: Partial<KnobTriSwitchProps> = {}) {
  const calls: string[] = []
  const element = (props: Partial<KnobTriSwitchProps>) => createElement(KnobTriSwitch, {
    scope: 'pkg',
    state,
    label: 'Group',
    onTarget: target => { calls.push(target) },
    onDragEnd: until => { calls.push(`ignore clicks until ${until}`) },
    ...extra,
    ...props,
  })
  let view!: ReactTestRenderer
  await act(async () => { view = create(element({})) })
  const button = () => view.root.findByType('button').props
  const send = (handler: Handler, event: object) => act(async () => { button()[handler]({ currentTarget, ...event }) })
  return {
    calls,
    button,
    position: () => button().style['--knobs-tri-pos'] as string,
    update: (props: Partial<KnobTriSwitchProps>) => act(async () => { view.update(element(props)) }),
    down: (event: object = {}) => send('onPointerDown', { pointerId: 1, button: 0, clientX: 126, ...event }),
    move: (deltaX: number, pointerId = 1) => send('onPointerMove', { pointerId, clientX: 126 + deltaX }),
    up: (deltaX: number, timeStamp = 0, pointerId = 1) =>
      send('onPointerUp', { pointerId, clientX: 126 + deltaX, timeStamp }),
    end: (handler: 'onPointerCancel' | 'onLostPointerCapture', pointerId = 1) => send(handler, { pointerId }),
    click: (clientX: number, timeStamp = 0, detail = 1) => send('onClick', { clientX, timeStamp, detail }),
    async key(key: string) {
      let prevented = false
      await send('onKeyDown', { key, preventDefault() { prevented = true } })
      return prevented
    },
  }
}

test('each state is announced as a checkbox with its name and description', async () => {
  for (const [state, checked, position] of [['off', false, '0'], ['mixed', 'mixed', '0.5'], ['on', true, '1']] as const) {
    const ui = await mount(state, { describedBy: 'hint' })
    const button = ui.button()
    assert.equal(button.role, 'checkbox')
    assert.equal(button.type, 'button')
    assert.equal(button['aria-checked'], checked)
    assert.equal(button['aria-label'], 'Group')
    assert.equal(button['aria-describedby'], 'hint')
    assert.equal(button['data-state'], state)
    assert.equal(button['data-knobs-tri-switch'], 'pkg')
    assert.equal(ui.position(), position)
    assert.deepEqual([button.disabled, button['aria-busy'], button['aria-disabled']], [false, undefined, undefined])
  }
  assert.equal((await mount('mixed', { autoFocus: true })).button().autoFocus, true)
})

test('a drag snaps to the nearer end, and from the middle follows a deliberate pull', async () => {
  const cases: readonly (readonly [KnobTriSwitchState, number, string | undefined])[] = [
    ['off', 15, undefined], ['off', 16, 'on'], ['off', -20, undefined],
    ['on', -16, undefined], ['on', -17, 'off'], ['on', 20, undefined],
    ['mixed', 5, undefined], ['mixed', 6, 'on'], ['mixed', -5, undefined], ['mixed', -6, 'off'],
  ]
  for (const [state, deltaX, target] of cases) {
    const ui = await mount(state)
    await ui.down()
    await ui.move(deltaX)
    await ui.up(deltaX, 1000)
    assert.deepEqual(ui.calls, ['ignore clicks until 1300', ...target === undefined ? [] : [target]], `${state} ${deltaX}`)
    assert.equal(ui.button()['data-dragging'], undefined)
  }
})

test('the thumb follows the pointer past the slop and stays inside the track', async () => {
  const ui = await mount('mixed')
  await ui.down()
  await ui.move(3)
  assert.deepEqual([ui.position(), ui.button()['data-dragging']], ['0.5', undefined])
  await ui.move(8)
  assert.deepEqual([ui.position(), ui.button()['data-dragging']], ['0.75', ''])
  await ui.move(80)
  assert.equal(ui.position(), '1')
  await ui.move(-80)
  assert.equal(ui.position(), '0')
  await ui.end('onPointerCancel')
  assert.deepEqual([ui.position(), ui.button()['data-dragging']], ['0.5', undefined])
  await ui.up(-80)
  assert.deepEqual(ui.calls, [], 'a canceled drag asks for nothing')

  await ui.down()
  await ui.move(-8)
  await ui.end('onLostPointerCapture')
  await ui.up(-8)
  assert.deepEqual(ui.calls, [])
})

test('a press within the slop stays a click', async () => {
  const ui = await mount('mixed')
  await ui.down()
  await ui.move(3)
  await ui.up(3, 1000)
  assert.deepEqual(ui.calls, [])
  await ui.click(129, 1001)
  assert.deepEqual(ui.calls, ['on'])
})

test('only the primary button and the first pointer drag', async () => {
  const ui = await mount('off')
  await ui.down({ button: 2 })
  await ui.move(20)
  await ui.up(20)
  assert.deepEqual(ui.calls, [])

  await ui.down()
  await ui.down({ pointerId: 2, clientX: 0 })
  await ui.move(20, 2)
  await ui.end('onPointerCancel', 2)
  await ui.up(20, 0, 2)
  assert.deepEqual([ui.position(), ui.calls], ['0', []])
  await ui.move(20)
  await ui.up(20, 1000)
  assert.deepEqual(ui.calls, ['ignore clicks until 1300', 'on'])
})

test('a click switches ends, and from the middle follows the clicked half', async () => {
  const cases = [
    ['off', 101, 'on'], ['on', 151, 'off'], ['mixed', 125, 'off'], ['mixed', 126, 'on'],
  ] as const
  for (const [state, clientX, target] of cases) {
    const ui = await mount(state)
    await ui.click(clientX)
    assert.deepEqual(ui.calls, [target], `${state} ${clientX}`)
  }
})

test('one pointer click after a drag belongs to it; keys, later clicks and new presses count', async () => {
  const drag = async () => {
    const ui = await mount('mixed')
    await ui.down()
    await ui.move(5)
    await ui.up(5, 1000)
    ui.calls.length = 0
    return ui
  }
  const trailing = await drag()
  await trailing.click(110, 1010)
  assert.deepEqual(trailing.calls, [])
  await trailing.click(110, 1020)
  assert.deepEqual(trailing.calls, ['off'], 'only one click is ignored')

  const late = await drag()
  await late.click(110, 1300)
  assert.deepEqual(late.calls, ['off'])

  const pressed = await drag()
  await pressed.down()
  await pressed.up(0, 1100)
  await pressed.click(110, 1100)
  assert.deepEqual(pressed.calls, ['off'])

  const typed = await drag()
  await typed.click(0, 1010, 0)
  assert.deepEqual(typed.calls, ['on'])
})

test('keys choose an end, and Space or Enter completes a partly on group', async () => {
  for (const [key, target] of [['ArrowLeft', 'off'], ['Home', 'off'], ['ArrowRight', 'on'], ['End', 'on']] as const) {
    const ui = await mount('mixed')
    assert.equal(await ui.key(key), true)
    assert.deepEqual(ui.calls, [target], key)
    const there = await mount(target)
    assert.equal(await there.key(key), true, 'the page does not scroll at an end either')
    assert.deepEqual(there.calls, [], `${key} at ${target}`)
  }
  const other = await mount('mixed')
  assert.equal(await other.key('Tab'), false)
  assert.deepEqual(other.calls, [])

  // The browser turns Space and Enter into a click without a pointer.
  for (const [state, target] of [['off', 'on'], ['mixed', 'on'], ['on', 'off']] as const) {
    const ui = await mount(state)
    await ui.click(0, 0, 0)
    assert.deepEqual(ui.calls, [target], state)
  }
})

const tryEverything = async (ui: Awaited<ReturnType<typeof mount>>) => {
  await ui.down()
  await ui.move(20)
  await ui.up(20)
  await ui.click(101)
  await ui.click(151)
  await ui.click(0, 0, 0)
  assert.equal(await ui.key('ArrowLeft'), false)
  assert.equal(await ui.key('End'), false)
}

test('a disabled switch ignores input', async () => {
  for (const state of ['off', 'mixed', 'on'] as const) {
    const ui = await mount(state, { disabled: true })
    assert.deepEqual([ui.button().disabled, ui.button()['aria-disabled']], [true, undefined])
    await tryEverything(ui)
    assert.deepEqual(ui.calls, [])
  }
})

test('a pending switch waits at its target, ignores input and stays focusable', async () => {
  for (const disabled of [false, true]) {
    const ui = await mount('mixed', { disabled, pendingTarget: 'on' })
    const button = ui.button()
    assert.deepEqual([button['aria-checked'], button['data-state'], ui.position()], [true, 'on', '1'])
    assert.deepEqual([button.disabled, button['aria-disabled'], button['aria-busy']], [false, true, true])
    await tryEverything(ui)
    assert.deepEqual(ui.calls, [])
  }
  const ui = await mount('on', { pendingTarget: 'off' })
  assert.equal(ui.button()['aria-checked'], false)
  await ui.update({ state: 'off', pendingTarget: undefined })
  assert.deepEqual([ui.button()['aria-checked'], ui.button()['aria-busy'], ui.button()['aria-disabled']], [false, undefined, undefined])
  await ui.key('End')
  assert.deepEqual(ui.calls, ['on'])
})

test('a switch disabled during a drag reports the drag but asks for nothing', async () => {
  const ui = await mount('mixed')
  await ui.down()
  await ui.move(20)
  await ui.update({ disabled: true })
  await ui.up(20, 1000)
  assert.deepEqual(ui.calls, ['ignore clicks until 1300'])
  assert.equal(ui.position(), '0.5')
})

test('styles stay with their consumer, keep full circles and respect reduced motion', () => {
  const css = knobTriSwitchCss('@miorin/dsh-example')
  const scope = '[data-knobs-tri-switch="@miorin/dsh-example"]'
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{/g)].map(([, prelude]) => prelude.trim())
  const selectors = [...new Set(
    rules.filter(rule => !rule.startsWith('@')).flatMap(rule => rule.split(',')).map(rule => rule.trim()),
  )]
  assert.ok(selectors.length > 10)
  for (const selector of selectors) assert.ok(selector.startsWith(scope), selector)
  assert.ok(knobTriSwitchCss('a"b').includes('[data-knobs-tri-switch="a\\"b"]'))

  const round = css.match(/border-radius: (?:999px|50%);\n\s*corner-shape: round;/g) ?? []
  assert.equal(round.length, 4)
  assert.equal(css.match(/border-radius: (?:999px|50%)/g)?.length, round.length)

  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
  const moving = selectors.filter(selector =>
    new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{[^}]*transition: (?!none)`).test(css))
  assert.equal(moving.length, 4)
  for (const selector of moving) assert.ok(reduced.includes(selector), selector)
})
