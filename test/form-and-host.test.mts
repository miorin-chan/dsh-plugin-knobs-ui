import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import {
  createSerialWriteQueue,
  defineZodLikeSchema,
  disableAutoSettingsForm,
  readVolatile,
  softAttachStorageDomain,
  type AutoSettingsHostContext,
  type StorageDomainSoftAttachContext,
} from '../dist/host.js'
import {
  KNOBS_LABELS,
  useKnobConfigForm,
  useKnobField,
  useKnobNumberDraft,
  type KnobConfigFormLike,
  type KnobConfigFormSnapshot,
  type KnobConfigFormState,
  type KnobField,
  type KnobNumberDraft,
  type KnobsSourceStatus,
  type UseKnobFieldOptions,
  type UseKnobNumberDraftOptions,
} from '../dist/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const PKG_ROOT = fileURLToPath(new URL('..', import.meta.url))

interface SampleConfig {
  readonly enabled: boolean
  readonly dwellSeconds: number
}

function createFormDouble<T extends object>(initial: KnobConfigFormSnapshot<T>) {
  let snapshot = initial
  const listeners = new Set<() => void>()
  const calls: Array<{ readonly key: string; readonly value: unknown }> = []
  let activeListeners = 0
  const form: KnobConfigFormLike<T> = {
    subscribe(listener) {
      listeners.add(listener)
      activeListeners += 1
      return () => {
        if (listeners.delete(listener)) activeListeners -= 1
      }
    },
    getSnapshot: () => snapshot,
    async set(key, value) {
      calls.push({ key, value })
      return true
    },
  }
  return {
    form,
    calls,
    listenerCount: () => activeListeners,
    publish(next: KnobConfigFormSnapshot<T>) {
      snapshot = next
      for (const listener of [...listeners]) listener()
    },
  }
}

test('useKnobConfigForm subscribes to snapshots, derives canEdit, normalizes values, and unsubscribes', async () => {
  const store = createFormDouble<SampleConfig>({
    status: 'loading',
    value: undefined,
    writable: false,
    revision: undefined,
  })
  let rawState!: KnobConfigFormState<SampleConfig, SampleConfig | undefined>
  let normState!: KnobConfigFormState<SampleConfig, SampleConfig>

  const normalize = (raw: SampleConfig | undefined): SampleConfig => ({
    enabled: raw?.enabled ?? true,
    dwellSeconds: raw?.dwellSeconds ?? 5,
  })

  function Harness() {
    rawState = useKnobConfigForm(store.form)
    normState = useKnobConfigForm(store.form, normalize)
    return null
  }

  let view!: ReactTestRenderer
  await act(async () => {
    view = create(createElement(Harness))
  })
  assert.equal(store.listenerCount(), 2)
  assert.equal(rawState.status, 'loading')
  assert.equal(rawState.canEdit, false)
  assert.equal(rawState.rawValue, undefined)
  assert.equal(rawState.value, undefined)
  assert.equal(rawState.revision, undefined)
  assert.deepEqual(normState.value, { enabled: true, dwellSeconds: 5 })

  await act(async () => {
    store.publish({
      status: 'ready',
      value: { enabled: false, dwellSeconds: 12 },
      writable: true,
      revision: 3,
    })
  })
  assert.equal(rawState.status, 'ready')
  assert.equal(rawState.writable, true)
  assert.equal(rawState.canEdit, true)
  assert.equal(rawState.revision, 3)
  assert.deepEqual(rawState.value, { enabled: false, dwellSeconds: 12 })
  assert.deepEqual(normState.value, { enabled: false, dwellSeconds: 12 })

  await act(async () => {
    store.publish({
      status: 'ready',
      value: { enabled: false, dwellSeconds: 12 },
      writable: false,
      revision: 4,
    })
  })
  assert.equal(normState.canEdit, false)
  assert.equal(normState.revision, 4)

  await act(async () => {
    view.unmount()
  })
  assert.equal(store.listenerCount(), 0)
})

test('useKnobField handles optimistic state, guards, custom equality, failures, and rowFeedback', async () => {
  let latest!: KnobField<number>
  const t = (key: keyof typeof KNOBS_LABELS.en) => KNOBS_LABELS.en[key]

  function Harness(props: UseKnobFieldOptions<number>) {
    latest = useKnobField(props)
    return null
  }

  const saved: number[] = []
  let resolveSave!: (ok: boolean) => void
  const save = (next: number) => {
    saved.push(next)
    return new Promise<boolean>((resolve) => { resolveSave = resolve })
  }

  let view!: ReactTestRenderer
  await act(async () => {
    view = create(createElement(Harness, { value: 10, status: 'loading', writable: false, save }))
  })
  assert.equal(latest.canEdit, false)
  assert.equal(latest.busy, true)
  assert.equal(latest.disabled, true)
  assert.equal(latest.feedbackKey, 'loading')
  assert.deepEqual(latest.rowFeedback(t, 'dwell-status'), {
    id: 'dwell-status',
    text: KNOBS_LABELS.en.loading,
    tone: 'status',
  })

  // Blocked while loading.
  await act(async () => { await latest.commit(20) })
  assert.deepEqual(saved, [])

  await act(async () => {
    view.update(createElement(Harness, {
      value: 10,
      status: 'ready',
      writable: true,
      save,
      equals: (a, b) => Math.abs(a - b) < 2,
    }))
  })
  assert.equal(latest.canEdit, true)
  assert.equal(latest.busy, false)
  assert.equal(latest.disabled, false)
  assert.equal(latest.feedbackKey, undefined)
  assert.equal(latest.rowFeedback(t), undefined)

  // No-op when custom equals considers the candidate unchanged.
  await act(async () => { await latest.commit(11) })
  assert.deepEqual(saved, [])

  // Start an in-flight write: optimistic value updates, duplicate commit is ignored.
  let pendingCommit!: Promise<void>
  await act(async () => {
    pendingCommit = latest.commit(20)
  })
  assert.equal(latest.value, 20)
  assert.equal(latest.committed, 10)
  assert.equal(latest.pending, 20)
  assert.equal(latest.busy, true)
  assert.equal(latest.disabled, true)
  assert.equal(latest.feedbackKey, 'saving')
  assert.deepEqual(latest.rowFeedback(t), {
    text: KNOBS_LABELS.en.saving,
    tone: 'status',
  })

  await act(async () => { await latest.commit(30) })
  assert.deepEqual(saved, [20])

  // Resolving false sets failed flag and alert feedback.
  await act(async () => {
    resolveSave(false)
    await pendingCommit
  })
  assert.equal(latest.value, 10)
  assert.equal(latest.pending, undefined)
  assert.equal(latest.failed, true)
  assert.equal(latest.feedbackKey, 'saveFailed')
  assert.deepEqual(latest.rowFeedback(t, 'err'), {
    id: 'err',
    text: KNOBS_LABELS.en.saveFailed,
    tone: 'alert',
  })

  // Rejection also marks failed.
  await act(async () => {
    view.update(createElement(Harness, {
      value: 10,
      status: 'ready',
      writable: true,
      save: async () => { throw new Error('network down') },
    }))
  })
  await act(async () => { await latest.commit(25) })
  assert.equal(latest.failed, true)
  assert.equal(latest.feedbackKey, 'saveFailed')

  // Unavailable and readOnly states report accurately when idle.
  const statusCases: ReadonlyArray<{ status: KnobsSourceStatus; writable: boolean; key: 'unavailable' | 'readOnly' }> = [
    { status: 'unavailable', writable: false, key: 'unavailable' },
    { status: 'ready', writable: false, key: 'readOnly' },
  ]
  for (const item of statusCases) {
    let statusField!: KnobField<boolean>
    function StatusHarness() {
      statusField = useKnobField({
        value: true,
        status: item.status,
        writable: item.writable,
        save: async () => true,
      })
      return null
    }
    await act(async () => { create(createElement(StatusHarness)) })
    assert.equal(statusField.canEdit, false)
    assert.equal(statusField.disabled, true)
    assert.equal(statusField.feedbackKey, item.key)
  }
})

test('useKnobNumberDraft validates, normalizes, handles Escape, clears invalid on value change, and resets cleanly', async () => {
  const parse = (raw: string): number | undefined => {
    const trimmed = raw.trim()
    if (!/^\d+$/.test(trimmed)) return undefined
    const n = Number(trimmed)
    return n >= 1 && n <= 60 ? n : undefined
  }
  const committed: number[] = []
  const onCommitValue = (next: number) => { committed.push(next) }
  let latest!: KnobNumberDraft
  let blurs = 0
  const node = { blur() { blurs += 1 } }

  function Harness(props: UseKnobNumberDraftOptions) {
    latest = useKnobNumberDraft(props)
    return createElement('input', { ...latest.fieldProps })
  }

  let view!: ReactTestRenderer
  await act(async () => {
    view = create(createElement(Harness, {
      value: 10,
      defaultValue: 5,
      parse,
      format: n => `${n}`,
      onCommitValue,
    }), { createNodeMock: () => node })
  })
  assert.equal(latest.draft, '10')
  assert.equal(latest.invalid, false)
  assert.equal(latest.canReset, true)

  // Blank input is not flagged invalid while typing, but committing it sets invalid.
  await act(async () => { latest.fieldProps.onFocus() })
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: '   ' } } as never) })
  assert.equal(latest.invalid, false)
  await act(async () => { latest.commit() })
  assert.equal(latest.invalid, true)
  assert.deepEqual(committed, [])

  // Out-of-range input flags invalid while typing; Escape reverts and skips blur commit.
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: '99' } } as never) })
  assert.equal(latest.invalid, true)
  await act(async () => {
    latest.fieldProps.onKeyDown({
      key: 'Escape',
      nativeEvent: { isComposing: false },
      currentTarget: { blur() { blurs += 1 } },
      preventDefault() {},
    } as never)
  })
  assert.equal(latest.draft, '10')
  assert.equal(latest.invalid, false)
  assert.equal(blurs, 1)
  await act(async () => { latest.fieldProps.onBlur() })
  assert.deepEqual(committed, [])

  // Valid unnormalized text commits once and normalizes the draft.
  await act(async () => { latest.fieldProps.onFocus() })
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: '007' } } as never) })
  assert.equal(latest.invalid, false)
  await act(async () => { latest.commit() })
  assert.equal(latest.draft, '7')
  assert.deepEqual(committed, [7])

  // Committing the same numeric value normalizes draft without firing onCommitValue.
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: '010' } } as never) })
  await act(async () => { latest.commit() })
  assert.equal(latest.draft, '10')
  assert.deepEqual(committed, [7])

  // External value change clears invalid even while focused.
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: 'abc' } } as never) })
  assert.equal(latest.invalid, true)
  await act(async () => {
    view.update(createElement(Harness, {
      value: 15,
      defaultValue: 5,
      parse,
      onCommitValue,
    }))
  })
  assert.equal(latest.invalid, false)
  assert.equal(latest.draft, 'abc')

  // Unfocused external value change syncs the draft.
  await act(async () => { latest.fieldProps.onBlur() })
  assert.equal(latest.invalid, true)
  await act(async () => {
    view.update(createElement(Harness, {
      value: 20,
      defaultValue: 5,
      parse,
      onCommitValue,
    }))
  })
  assert.equal(latest.invalid, false)
  assert.equal(latest.draft, '20')

  // Reset while focused suppresses blur commit, clears invalid, resets draft, and commits default.
  let prevented = false
  latest.preventBlurOnPointerDown({ preventDefault() { prevented = true } })
  assert.equal(prevented, true)
  await act(async () => { latest.fieldProps.onFocus() })
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: 'bad' } } as never) })
  assert.equal(latest.invalid, true)
  await act(async () => { latest.resetToDefault() })
  assert.equal(latest.draft, '5')
  assert.equal(latest.invalid, false)
  assert.equal(blurs, 2)
  await act(async () => { latest.fieldProps.onBlur() })
  assert.deepEqual(committed, [7, 5])

  // When value already equals defaultValue, canReset tracks invalid and reset does not commit.
  await act(async () => {
    view.update(createElement(Harness, {
      value: 5,
      defaultValue: 5,
      parse,
      onCommitValue,
    }))
  })
  assert.equal(latest.canReset, false)
  await act(async () => { latest.fieldProps.onFocus() })
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: 'bad' } } as never) })
  assert.equal(latest.canReset, true)
  await act(async () => { latest.resetToDefault() })
  assert.equal(latest.draft, '5')
  assert.equal(latest.invalid, false)
  assert.deepEqual(committed, [7, 5])
})

test('useKnobNumberDraft keeps invalid text on blur, supports cancel(), and prefers onResetValue', async () => {
  const parse = (raw: string): number | undefined => {
    const trimmed = raw.trim()
    if (!/^\d+$/.test(trimmed)) return undefined
    const n = Number(trimmed)
    return n >= 1 && n <= 60 ? n : undefined
  }
  const committed: number[] = []
  let resets = 0
  const onCommitValue = (next: number) => { committed.push(next) }
  const onResetValue = () => { resets += 1 }
  let latest!: KnobNumberDraft
  const node = { blur() {} }

  function Harness(props: UseKnobNumberDraftOptions) {
    latest = useKnobNumberDraft(props)
    return createElement('input', { ...latest.fieldProps })
  }

  let view!: ReactTestRenderer
  await act(async () => {
    view = create(createElement(Harness, {
      value: 10,
      defaultValue: 5,
      parse,
      format: n => `${n}s`,
      onCommitValue,
      onResetValue,
    }), { createNodeMock: () => node })
  })
  assert.equal(latest.draft, '10s')

  // Blurring an invalid draft keeps both invalid === true and the invalid text visible.
  await act(async () => { latest.fieldProps.onFocus() })
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: '99' } } as never) })
  await act(async () => { latest.fieldProps.onBlur() })
  assert.equal(latest.focused, false)
  assert.equal(latest.invalid, true)
  assert.equal(latest.draft, '99')
  assert.deepEqual(committed, [])

  // cancel() clears invalid and restores format(value) without committing.
  await act(async () => { latest.cancel() })
  assert.equal(latest.invalid, false)
  assert.equal(latest.draft, '10s')
  assert.deepEqual(committed, [])
  assert.equal(resets, 0)

  // onResetValue is invoked instead of onCommitValue(defaultValue) when value !== defaultValue.
  await act(async () => { latest.resetToDefault() })
  assert.equal(latest.draft, '5s')
  assert.equal(latest.invalid, false)
  assert.equal(resets, 1)
  assert.deepEqual(committed, [])

  // When value already equals defaultValue, resetToDefault() clears invalid without invoking onResetValue.
  await act(async () => {
    view.update(createElement(Harness, {
      value: 5,
      defaultValue: 5,
      parse,
      format: n => `${n}s`,
      onCommitValue,
      onResetValue,
    }))
  })
  await act(async () => { latest.fieldProps.onFocus() })
  await act(async () => { latest.fieldProps.onChange({ currentTarget: { value: 'bad' } } as never) })
  await act(async () => { latest.resetToDefault() })
  assert.equal(latest.draft, '5s')
  assert.equal(latest.invalid, false)
  assert.equal(resets, 1)
  assert.deepEqual(committed, [])
})

test('host helpers configure settings, read volatile wrappers, and build Zod-like schemas', () => {
  const fiber = { id: 'example-plugin' }
  const calls: Array<{ readonly presentation: { readonly auto?: boolean }; readonly owner: unknown }> = []
  const labels: Array<string | undefined> = []
  let disposed = false
  let registeredCleanup: (() => void) | undefined

  const ctx: AutoSettingsHostContext<typeof fiber> = {
    fiber,
    inject(deps, callback) {
      assert.deepEqual(deps, ['settings'])
      callback({
        settings: {
          configure(presentation, owner) {
            calls.push({ presentation, owner })
            return () => { disposed = true }
          },
        },
        effect(execute, label) {
          labels.push(label)
          registeredCleanup = execute()
        },
      })
    },
  }

  disableAutoSettingsForm(ctx, 'example: custom panel')
  assert.deepEqual(calls, [{ presentation: { auto: false }, owner: fiber }])
  assert.deepEqual(labels, ['example: custom panel'])
  registeredCleanup?.()
  assert.equal(disposed, true)

  assert.equal(readVolatile(undefined, 10), 10)
  assert.equal(readVolatile(25, 10), 25)
  assert.equal(readVolatile({ get: () => 42 }, 10), 42)
  assert.equal(readVolatile({ get: () => undefined }, 10), 10)
  assert.equal(readVolatile({ get: () => 0 }, 10), 0)
  assert.equal(readVolatile(Object.assign(() => {}, { get: () => false }), true), false)

  const simple = defineZodLikeSchema<number>((raw) => {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) throw new RangeError('bad number')
    return raw
  })
  assert.equal(simple.parse(7), 7)
  assert.deepEqual(simple.safeParse(7), { success: true, data: 7 })
  const badSimple = simple.safeParse('oops')
  assert.equal(badSimple.success, false)
  assert.ok(badSimple.error instanceof RangeError)
  assert.equal(badSimple.error.message, 'bad number')

  let parseCalls = 0
  const guarded = defineZodLikeSchema<{ readonly count: number }>({
    guard: (raw) => typeof raw === 'object' && raw !== null && typeof (raw as { count?: unknown }).count === 'number',
    message: 'Invalid record',
    parse: (raw) => {
      parseCalls += 1
      return { count: (raw as { count: number }).count }
    },
  })
  const rejected = guarded.safeParse('nope')
  assert.equal(rejected.success, false)
  assert.ok(rejected.error instanceof TypeError)
  assert.equal(rejected.error.message, 'Invalid record')
  assert.equal(parseCalls, 0)
  assert.deepEqual(guarded.safeParse({ count: 3 }), { success: true, data: { count: 3 } })
  assert.equal(parseCalls, 1)
})

test('createSerialWriteQueue serializes tasks and keeps running after failures with or without onError', async () => {
  const order: string[] = []
  const errors: unknown[] = []
  let releaseFirst!: () => void

  const handled = createSerialWriteQueue((error) => { errors.push(error) })
  const first = handled.enqueue(async () => {
    order.push('first:start')
    await new Promise<void>((resolve) => { releaseFirst = resolve })
    order.push('first:end')
  })
  const boom = new Error('write failed')
  const second = handled.enqueue(async () => {
    order.push('second:throw')
    throw boom
  })
  const third = handled.enqueue(async () => {
    order.push('third')
  })

  await Promise.resolve()
  assert.deepEqual(order, ['first:start'])
  releaseFirst()
  await Promise.all([first, second, third, handled.flush()])
  assert.deepEqual(order, ['first:start', 'first:end', 'second:throw', 'third'])
  assert.deepEqual(errors, [boom])

  const unhandledOrder: string[] = []
  const raw = createSerialWriteQueue()
  const rawBoom = new Error('raw failure')
  const failing = raw.enqueue(async () => {
    unhandledOrder.push('fail')
    throw rawBoom
  })
  const recovery = raw.enqueue(async () => {
    unhandledOrder.push('after')
  })
  await assert.rejects(() => failing, (error) => error === rawBoom)
  await recovery
  await raw.flush()
  assert.deepEqual(unhandledOrder, ['fail', 'after'])
})

test('softAttachStorageDomain handles synchronous get, deferred inject, mid-attach dispose race, scope cleanup, and errors', async () => {
  // 1. Synchronous ctx.get('storageDomain') attaches immediately without calling inject.
  const events: string[] = []
  let injectCalled = false
  const syncCtx: StorageDomainSoftAttachContext<{ id: string }> = {
    get(name) {
      assert.equal(name, 'storageDomain')
      return { id: 'sync' }
    },
    inject() {
      injectCalled = true
    },
  }
  const syncAttachment = softAttachStorageDomain(syncCtx, {
    label: 'sync-attach',
    async attach(facility) {
      events.push(`attach:${facility.id}`)
      return async () => {
        events.push(`detach:${facility.id}`)
      }
    },
  })
  assert.equal(injectCalled, false)
  await syncAttachment.dispose()
  await syncAttachment.dispose()
  assert.deepEqual(events, ['attach:sync', 'detach:sync'])

  // 2. Deferred inject + mid-attach dispose race awaits in-flight attach, runs detach once, and disposes fork.
  let injectCallback: ((scope: {
    readonly storageDomain: { id: string }
    effect(execute: () => () => unknown, label?: string): unknown
  }) => void) | undefined
  let forkDisposed = 0
  let effectCleanup: (() => unknown) | undefined
  const raceEvents: string[] = []
  let resolveAttach!: (detach: () => Promise<void>) => void
  const deferredLabels: Array<string | undefined> = []

  const deferredCtx: StorageDomainSoftAttachContext<{ id: string }> = {
    get() { return undefined },
    inject(deps, callback) {
      assert.deepEqual(deps, ['storageDomain'])
      injectCallback = callback
      return {
        dispose() {
          forkDisposed += 1
          effectCleanup?.()
        },
      }
    },
  }
  const deferredAttachment = softAttachStorageDomain(deferredCtx, {
    label: 'deferred-attach',
    async attach(facility) {
      raceEvents.push(`start:${facility.id}`)
      return new Promise<() => Promise<void>>((resolve) => { resolveAttach = resolve })
    },
  })

  assert.ok(injectCallback !== undefined)
  injectCallback({
    storageDomain: { id: 'deferred' },
    effect(execute, label) {
      deferredLabels.push(label)
      effectCleanup = execute()
    },
  })
  await Promise.resolve()
  assert.deepEqual(raceEvents, ['start:deferred'])
  assert.deepEqual(deferredLabels, ['deferred-attach'])

  let disposeResolved = false
  const disposing = deferredAttachment.dispose().then(() => { disposeResolved = true })
  await Promise.resolve()
  assert.equal(disposeResolved, false)
  assert.equal(forkDisposed, 1)

  resolveAttach(async () => {
    raceEvents.push('detach:deferred')
  })
  await disposing
  await deferredAttachment.dispose()
  assert.equal(disposeResolved, true)
  assert.equal(forkDisposed, 1)
  assert.deepEqual(raceEvents, ['start:deferred', 'detach:deferred'])

  // 3. Disposing before inject fires prevents attach from running later.
  let lateCallback: ((scope: { readonly storageDomain: { id: string } }) => void) | undefined
  let lateForkDisposed = 0
  let lateAttached = false
  const neverCtx: StorageDomainSoftAttachContext<{ id: string }> = {
    inject(_deps, callback) {
      lateCallback = callback
      return { dispose() { lateForkDisposed += 1 } }
    },
  }
  const neverAttachment = softAttachStorageDomain(neverCtx, {
    async attach() { lateAttached = true },
  })
  await neverAttachment.dispose()
  assert.equal(lateForkDisposed, 1)
  lateCallback?.({ storageDomain: { id: 'late' } })
  await Promise.resolve()
  assert.equal(lateAttached, false)

  // 4. Errors in attach, detach, and fork.dispose route to onError.
  const reported: unknown[] = []
  const attachError = new Error('attach boom')
  const failingAttach = softAttachStorageDomain(
    { get: () => ({ id: 'bad' }) },
    {
      async attach() { throw attachError },
      onError(error) { reported.push(error) },
    },
  )
  await failingAttach.dispose()
  assert.deepEqual(reported, [attachError])

  const teardownReported: unknown[] = []
  const detachError = new Error('detach boom')
  const forkError = new Error('fork boom')
  let triggerScope!: (scope: { readonly storageDomain: { id: string } }) => void
  const failingTeardown = softAttachStorageDomain(
    {
      inject(_deps, callback) {
        triggerScope = callback
        return { dispose() { throw forkError } }
      },
    },
    {
      async attach() { return async () => { throw detachError } },
      onError(error) { teardownReported.push(error) },
    },
  )
  triggerScope({ storageDomain: { id: 'bad-teardown' } })
  await Promise.resolve()
  await failingTeardown.dispose()
  assert.deepEqual(teardownReported, [forkError, detachError])
})

test('dist declarations do not leak @deepseek-ai/ or zod, and dist/host.js has zero react imports', async () => {
  const distDir = join(PKG_ROOT, 'dist')
  const dtsFiles = (await readdir(distDir)).filter(name => name.endsWith('.d.ts')).sort()
  assert.ok(dtsFiles.length > 0, 'expected emitted declaration files in dist/')
  for (const name of dtsFiles) {
    const raw = await readFile(join(distDir, name), 'utf8')
    const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    assert.ok(!code.includes('@deepseek-ai/'), `dist/${name} leaked @deepseek-ai/`)
    assert.ok(!/(?:from|import\s*\()\s*['"]zod(?:\/|['"])/.test(code), `dist/${name} leaked zod`)
  }

  const hostRaw = await readFile(join(distDir, 'host.js'), 'utf8')
  const hostJs = hostRaw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  assert.ok(!/(?:from|import\s*\(|require\s*\()\s*['"]react(?:\/|['"])/.test(hostJs), 'dist/host.js imported react')
  assert.ok(!hostJs.includes('@deepseek-ai/'), 'dist/host.js referenced @deepseek-ai/')
  assert.ok(!/(?:from|import\s*\(|require\s*\()\s*['"]zod(?:\/|['"])/.test(hostJs), 'dist/host.js imported zod')
})
