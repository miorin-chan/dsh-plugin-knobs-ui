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
