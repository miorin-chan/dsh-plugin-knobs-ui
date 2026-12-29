/**
 * Host-only helpers for plugins that provide their own detail-page settings panel.
 * Keep this module free of `react`, `@deepseek-ai/*`, and `zod` imports.
 */

/** Structural slice of DSH's `settings` service used to disable the auto-generated form. */
export interface AutoSettingsService {
  configure(presentation: { readonly auto?: boolean }, owner?: any): () => void
}

/** Structural slice of a Cordis `Context` accepted by {@link disableAutoSettingsForm}. */
export interface AutoSettingsHostContext<TFiber = any> {
  readonly fiber: TFiber
  inject(
    deps: readonly ['settings'],
    callback: (scope: {
      readonly settings: AutoSettingsService
      effect(execute: () => () => void, label?: string): unknown
    }) => void,
  ): unknown
}

/**
 * Tell DSH's `settings` service not to auto-generate a generic settings form for the calling
 * plugin instance, because the plugin renders a custom detail-page panel instead.
 */
export function disableAutoSettingsForm<TFiber = any>(
  ctx: AutoSettingsHostContext<TFiber>,
  label?: string,
): void {
  ctx.inject(['settings'], (scope) => {
    scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber), label)
  })
}

/** Structural slice of a Schemastery volatile config wrapper exposing `.get()`. */
export interface VolatileLike<T> {
  get(): T | undefined
}

/**
 * Read a volatile config wrapper via `.get()` or accept a plain value directly,
 * returning `fallback` when the wrapper or its resolved value is `undefined`.
 */
export function readVolatile<T>(field: VolatileLike<T> | T | undefined, fallback: T): T {
  if (field === undefined) return fallback
  const value = (typeof field === 'object' || typeof field === 'function')
    && field !== null
    && 'get' in field
    && typeof (field as { readonly get?: unknown }).get === 'function'
    ? (field as VolatileLike<T>).get()
    : (field as T)
  return value === undefined ? fallback : value
}

/** Outcome shape matching Zod's `safeParse` contract without importing `zod`. */
export type ZodLikeSafeParseResult<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly error: Error }

/** Minimal `{ parse, safeParse }` schema accepted by DSH storage tables. */
export interface ZodLikeSchema<T> {
  parse(value: unknown): T
  safeParse(value: unknown): ZodLikeSafeParseResult<T>
}

/** Options object accepted by {@link defineZodLikeSchema}. */
export interface ZodLikeSchemaOptions<T> {
  readonly parse: (value: unknown) => T
  readonly guard?: (value: unknown) => boolean
  readonly message?: string
}

/**
 * Create a lightweight `{ parse, safeParse }` validator compatible with Zod-typed DSH APIs
 * without bundling `zod`. Pass `TTarget` (such as `ZodType<MyRecord>`) to avoid call-site casts.
 */
export function defineZodLikeSchema<T, TTarget = ZodLikeSchema<T>>(
  parseOrOptions: ((value: unknown) => T) | ZodLikeSchemaOptions<T>,
): TTarget {
  const parse = typeof parseOrOptions === 'function' ? parseOrOptions : parseOrOptions.parse
  const guard = typeof parseOrOptions === 'function' ? undefined : parseOrOptions.guard
  const message = typeof parseOrOptions === 'function' ? undefined : parseOrOptions.message

  const schema: ZodLikeSchema<T> = {
    parse(value: unknown): T {
      return parse(value)
    },
    safeParse(value: unknown): ZodLikeSafeParseResult<T> {
      if (guard !== undefined && !guard(value)) {
        return { success: false, error: new TypeError(message ?? 'Invalid value') }
      }
      try {
        return { success: true, data: parse(value) }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error : new TypeError(message ?? String(error)),
        }
      }
    },
  }
  return schema as unknown as TTarget
}

/** Serializes async write tasks so they run strictly one at a time in enqueue order. */
export interface SerialWriteQueue {
  enqueue(task: () => Promise<void>): Promise<void>
  flush(): Promise<void>
}

/**
 * Create a serial async write queue.
 * When `onError` is provided, failures invoke `onError` and resolve without breaking subsequent
 * queued writes; when omitted, the returned promise rejects while keeping the queue alive.
 */
export function createSerialWriteQueue(onError?: (error: unknown) => void): SerialWriteQueue {
  let tail: Promise<void> = Promise.resolve()

  return {
    enqueue(task: () => Promise<void>): Promise<void> {
      const run = tail.then(task)
      if (onError !== undefined) {
        const handled = run.catch((error: unknown) => {
          onError(error)
        })
        tail = handled
        return handled
      }
      tail = run.catch(() => {})
      return run
    },
    flush(): Promise<void> {
      return tail
    },
  }
}

/** Structural slice of a Cordis `Context` accepted by {@link softAttachStorageDomain}. */
export interface StorageDomainSoftAttachContext<TFacility> {
  get?(name: 'storageDomain'): TFacility | undefined
  inject?(
    deps: readonly ['storageDomain'],
    callback: (scope: {
      readonly storageDomain: TFacility
      effect?(execute: () => () => unknown, label?: string): unknown
    }) => unknown,
  ): { dispose?(): unknown } | void
}

/** Options accepted by {@link softAttachStorageDomain}. */
export interface SoftAttachStorageDomainOptions<TFacility> {
  readonly label?: string
  readonly attach: (facility: TFacility) => Promise<(() => Promise<void> | void) | void>
  readonly onError?: (error: unknown) => void
}

/** Idempotent disposable handle returned by {@link softAttachStorageDomain}. */
export interface StorageDomainAttachment {
  readonly dispose: () => Promise<void>
}

/**
 * Attach to `storageDomain` without blocking host startup: attaches immediately when
 * `ctx.get('storageDomain')` returns a facility, otherwise subscribes through
 * `ctx.inject(['storageDomain'], ...)`. Disposal awaits any in-flight attach, runs its returned
 * detach cleanup immediately when already disposed, disposes any inject fork, and is idempotent.
 */
export function softAttachStorageDomain<TFacility>(
  ctx: StorageDomainSoftAttachContext<TFacility>,
  options: SoftAttachStorageDomainOptions<TFacility>,
): StorageDomainAttachment {
  let disposed = false
  let disposePromise: Promise<void> | undefined
  let fork: { dispose?(): unknown } | void | undefined
  const activeStops = new Set<() => Promise<void>>()

  const start = (facility: TFacility): (() => Promise<void>) => {
    let active = true
    let detach: (() => Promise<void> | void) | undefined
    let detachPromise: Promise<void> | undefined
    let stopPromise: Promise<void> | undefined

    const runDetach = (): Promise<void> => {
      if (detachPromise !== undefined) return detachPromise
      const fn = detach
      detach = undefined
      if (fn === undefined) return Promise.resolve()
      detachPromise = Promise.resolve()
        .then(() => fn())
        .catch((error: unknown) => {
          options.onError?.(error)
        })
      return detachPromise
    }

    const ready = Promise.resolve()
      .then(() => options.attach(facility))
      .then(
        async (cleanup) => {
          if (typeof cleanup === 'function') {
            detach = cleanup
            if (!active) await runDetach()
          }
        },
        (error: unknown) => {
          options.onError?.(error)
        },
      )

    const stop = (): Promise<void> => {
      active = false
      if (stopPromise === undefined) {
        stopPromise = ready.then(runDetach).finally(() => {
          activeStops.delete(stop)
        })
      }
      return stopPromise
    }

    activeStops.add(stop)
    return stop
  }

  const immediate = ctx.get?.('storageDomain')
  if (immediate !== undefined) {
    start(immediate)
  } else {
    fork = ctx.inject?.(['storageDomain'], (scope) => {
      if (disposed) return
      const stop = start(scope.storageDomain)
      if (typeof scope.effect === 'function') {
        scope.effect(() => () => {
          void stop()
        }, options.label)
      }
    })
  }

  return {
    dispose(): Promise<void> {
      if (disposePromise !== undefined) return disposePromise
      disposed = true
      const currentFork = fork
      fork = undefined
      disposePromise = (async () => {
        try {
          await currentFork?.dispose?.()
        } catch (error) {
          options.onError?.(error)
        }
        const stops = [...activeStops]
        activeStops.clear()
        await Promise.all(stops.map(stop => stop()))
      })()
      return disposePromise
    },
  }
}
