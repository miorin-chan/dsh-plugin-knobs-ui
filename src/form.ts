import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { KnobFeedback } from './components.js'
import { useKnobTextDraft, type KnobTextDraft } from './draft.js'
import { knobsFeedbackKey, knobsFeedbackTone, useKnobSave, type KnobsSourceStatus } from './feedback.js'
import type { KnobsFeedbackKey } from './labels.js'

/** Sync snapshot shape shared with DSH's `ConfigFormSnapshot<T>`. */
export interface KnobConfigFormSnapshot<T> {
  readonly status: KnobsSourceStatus
  readonly value: T | undefined
  readonly writable: boolean
  readonly revision?: number | undefined
}

/** Structural contract matching DSH's `ConfigForm<T>` and test-kit stand-ins. */
export interface KnobConfigFormLike<T extends object> {
  readonly subscribe: (listener: () => void) => () => void
  readonly getSnapshot: () => KnobConfigFormSnapshot<T>
  readonly set: <K extends keyof T & string>(key: K, value: T[K]) => Promise<boolean>
}

/** Reactive view over a {@link KnobConfigFormLike} returned by {@link useKnobConfigForm}. */
export interface KnobConfigFormState<T extends object, N = T | undefined> {
  readonly status: KnobsSourceStatus
  readonly writable: boolean
  readonly canEdit: boolean
  readonly revision: number | undefined
  readonly rawValue: T | undefined
  readonly value: N
}

/**
 * Subscribe to a DSH `ConfigForm` (or structural stand-in) through `useSyncExternalStore`,
 * exposing its editability flag, revision, raw value, and optional normalized view.
 */
export function useKnobConfigForm<T extends object>(
  form: KnobConfigFormLike<T>,
): KnobConfigFormState<T, T | undefined>
export function useKnobConfigForm<T extends object, N>(
  form: KnobConfigFormLike<T>,
  normalize: (raw: T | undefined) => N,
): KnobConfigFormState<T, N>
export function useKnobConfigForm<T extends object, N = T | undefined>(
  form: KnobConfigFormLike<T>,
  normalize?: (raw: T | undefined) => N,
): KnobConfigFormState<T, N> {
  const subscribe = useCallback((listener: () => void) => form.subscribe(listener), [form])
  const getSnapshot = useCallback(() => form.getSnapshot(), [form])
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const { status, writable, revision, value: rawValue } = snapshot
  const canEdit = status === 'ready' && writable
  const value = (normalize === undefined ? rawValue : normalize(rawValue)) as N
  return { status, writable, canEdit, revision, rawValue, value }
}

export interface UseKnobFieldOptions<T> {
  /** Committed value read from the config source. */
  readonly value: T
  readonly status: KnobsSourceStatus
  readonly writable: boolean
  /** Persist a new value and resolve `true` when accepted. */
  readonly save: (next: T) => Promise<boolean>
  /** Equality predicate used to skip redundant writes (`Object.is` by default). */
  readonly equals?: (left: T, right: T) => boolean
}

export interface KnobField<T> {
  /** Optimistic value shown while a write is in flight (`pending ?? committed`). */
  readonly value: T
  /** Latest committed value passed in from the config source. */
  readonly committed: T
  /** Value currently being written, or `undefined` when idle. */
  readonly pending: T | undefined
  /** Whether the last save resolved `false` or threw. */
  readonly failed: boolean
  /** `status === 'ready' && writable`. */
  readonly canEdit: boolean
  /** `pending !== undefined || status === 'loading'`. */
  readonly busy: boolean
  /** `!canEdit || pending !== undefined`. */
  readonly disabled: boolean
  /** Selected feedback message key, or `undefined` when the row stays silent. */
  readonly feedbackKey: KnobsFeedbackKey | undefined
  /** Persist `next` unless editing is blocked, a write is in flight, or `equals(next, committed)`. */
  readonly commit: (next: T) => Promise<void>
  /** Build a `KnobRow` feedback object using `t`, or `undefined` when silent. */
  readonly rowFeedback: (
    t: (key: KnobsFeedbackKey) => string,
    id?: string,
  ) => KnobFeedback | undefined
}

/**
 * Combine `useKnobSave`, editability guards, no-op deduplication, and `knobsFeedbackKey`
 * into one state handle for a single knob row.
 */
export function useKnobField<T>({
  value: committed,
  status,
  writable,
  save,
  equals = Object.is,
}: UseKnobFieldOptions<T>): KnobField<T> {
  const saveState = useKnobSave<T>(save)
  const canEdit = status === 'ready' && writable
  const busy = saveState.pending !== undefined || status === 'loading'
  const disabled = !canEdit || saveState.pending !== undefined
  const value = saveState.pending !== undefined ? saveState.pending : committed
  const feedbackKey = knobsFeedbackKey({
    status,
    writable,
    saving: saveState.pending !== undefined,
    failed: saveState.failed,
  })

  const commit = async (next: T): Promise<void> => {
    if (!canEdit || saveState.pending !== undefined || equals(next, committed)) return
    await saveState.commit(next)
  }

  const rowFeedback = (
    t: (key: KnobsFeedbackKey) => string,
    id?: string,
  ): KnobFeedback | undefined => {
    if (feedbackKey === undefined) return undefined
    return {
      ...(id !== undefined ? { id } : {}),
      text: t(feedbackKey),
      tone: knobsFeedbackTone(feedbackKey),
    }
  }

  return {
    value,
    committed,
    pending: saveState.pending,
    failed: saveState.failed,
    canEdit,
    busy,
    disabled,
    feedbackKey,
    commit,
    rowFeedback,
  }
}

export interface UseKnobNumberDraftOptions {
  /** Committed numeric value mirrored into the draft when unfocused. */
  readonly value: number
  /** Optional default value enabling `canReset` and `resetToDefault()`. */
  readonly defaultValue?: number
  /** Whether edits and resets may commit (`true` by default). */
  readonly canEdit?: boolean
  /** Parse raw input text into a valid number, or return `undefined` when invalid. */
  readonly parse: (raw: string) => number | undefined
  /** Format a number for display in the input (`String` by default). */
  readonly format?: (value: number) => string
  /** Called with the parsed number only when it differs from `value`. */
  readonly onCommitValue: (value: number) => void
  /** Optional custom callback invoked by `resetToDefault()` instead of `onCommitValue(defaultValue)`. */
  readonly onResetValue?: () => void
}

export interface KnobNumberDraft {
  readonly draft: string
  readonly invalid: boolean
  readonly focused: boolean
  /** `defaultValue !== undefined && (value !== defaultValue || invalid)`. */
  readonly canReset: boolean
  readonly setDraft: (next: string) => void
  readonly commit: () => void
  /** Clear `invalid` and restore the formatted committed `value` without committing. */
  readonly cancel: () => void
  /** Reset the draft to `defaultValue ?? value`, clear `invalid`, suppress blur-commit races, and commit if changed. */
  readonly resetToDefault: () => void
  /** Attach to a companion reset button's `onPointerDown` so blur does not race the reset click. */
  readonly preventBlurOnPointerDown: (event: { preventDefault: () => void }) => void
  readonly fieldProps: KnobTextDraft<HTMLInputElement>['fieldProps']
}

/**
 * Manage numeric draft text, live validity state, normalized commit, `Escape` revert,
 * and reset-to-default behavior on top of {@link useKnobTextDraft}.
 */
export function useKnobNumberDraft({
  value,
  defaultValue,
  canEdit = true,
  parse,
  format = String,
  onCommitValue,
  onResetValue,
}: UseKnobNumberDraftOptions): KnobNumberDraft {
  const [invalid, setInvalid] = useState(false)
  const formattedValue = format(value)
  const formattedDefault = defaultValue === undefined ? undefined : format(defaultValue)

  useEffect(() => {
    setInvalid(false)
  }, [value])

  const textDraft = useKnobTextDraft<HTMLInputElement>({
    value: formattedValue,
    resetValue: formattedDefault ?? formattedValue,
    canEdit,
    multiline: false,
    onCommit: (raw) => {
      const parsed = parse(raw)
      if (parsed === undefined) {
        setInvalid(true)
        return
      }
      setInvalid(false)
      if (parsed !== value) onCommitValue(parsed)
      return format(parsed)
    },
    onDraftChange: (next) => {
      setInvalid(next.trim() !== '' && parse(next) === undefined)
    },
    onCancel: () => {
      setInvalid(false)
    },
  })

  const cancel = (): void => {
    setInvalid(false)
    textDraft.setDraft(formattedValue)
  }

  const resetToDefault = (): void => {
    if (!canEdit) return
    textDraft.reset()
    if (defaultValue !== undefined && value !== defaultValue) {
      if (onResetValue) onResetValue()
      else onCommitValue(defaultValue)
    }
  }

  const canReset = defaultValue !== undefined && (value !== defaultValue || invalid)

  return {
    draft: textDraft.draft,
    invalid,
    focused: textDraft.focused,
    canReset,
    setDraft: textDraft.setDraft,
    commit: textDraft.commit,
    cancel,
    resetToDefault,
    preventBlurOnPointerDown: textDraft.preventBlurOnPointerDown,
    fieldProps: textDraft.fieldProps,
  }
}
