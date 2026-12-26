import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react'

export interface UseKnobTextDraftOptions {
  /** Committed value mirrored into the draft whenever the field is not focused. */
  readonly value: string
  /** Value shown after `reset()` (defaults to `value`). */
  readonly resetValue?: string
  /** Whether edits may be committed (`true` by default). */
  readonly canEdit?: boolean
  /**
   * Commit shortcut mode: single-line fields commit on `Enter` (ignoring IME
   * composition); multi-line fields commit on `Meta`/`Ctrl` + `Enter`.
   */
  readonly multiline?: boolean
  /**
   * Commit the current draft. Return a normalized string to update the visible
   * draft in place.
   */
  readonly onCommit: (draft: string) => string | boolean | void
  /** Called on every edit with the new draft string. */
  readonly onDraftChange?: (next: string) => void
  /** Called on `Escape` and `reset()` to clear transient validation state. */
  readonly onCancel?: () => void
}

export interface KnobTextDraft<E extends HTMLInputElement | HTMLTextAreaElement> {
  readonly draft: string
  readonly focused: boolean
  readonly setDraft: (next: string) => void
  readonly commit: () => void
  readonly reset: () => void
  /** Attach to a companion reset button's `onPointerDown` so blur does not race the reset click. */
  readonly preventBlurOnPointerDown: (event: { preventDefault: () => void }) => void
  readonly fieldProps: {
    readonly ref: RefObject<E | null>
    readonly value: string
    readonly onFocus: () => void
    readonly onBlur: () => void
    readonly onChange: (event: ChangeEvent<E>) => void
    readonly onKeyDown: (event: KeyboardEvent<E>) => void
  }
}

/**
 * Manage draft text, external value sync while unfocused, keyboard commit/cancel,
 * and reset-vs-blur race prevention for single-line and multi-line knob inputs.
 */
export function useKnobTextDraft<E extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement | HTMLTextAreaElement>({
  value,
  resetValue,
  canEdit = true,
  multiline = false,
  onCommit,
  onDraftChange,
  onCancel,
}: UseKnobTextDraftOptions): KnobTextDraft<E> {
  const ref = useRef<E | null>(null)
  const skipBlurRef = useRef(false)
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setDraft(value)
  }, [value, focused])

  const commit = (): void => {
    if (!canEdit) return
    const outcome = onCommit(draft)
    if (typeof outcome === 'string') setDraft(outcome)
  }

  const reset = (): void => {
    onCancel?.()
    setDraft(resetValue ?? value)
    if (focused) {
      skipBlurRef.current = true
      ref.current?.blur()
    }
  }

  const preventBlurOnPointerDown = (event: { preventDefault: () => void }): void => {
    event.preventDefault()
  }

  const fieldProps = {
    ref,
    value: draft,
    onFocus: () => {
      setFocused(true)
    },
    onBlur: () => {
      const skip = skipBlurRef.current
      skipBlurRef.current = false
      setFocused(false)
      if (!skip) commit()
    },
    onChange: (event: ChangeEvent<E>) => {
      const next = event.currentTarget.value
      setDraft(next)
      onDraftChange?.(next)
    },
    onKeyDown: (event: KeyboardEvent<E>) => {
      const isComposing = (event.nativeEvent as { readonly isComposing?: boolean } | undefined)?.isComposing === true
      const shouldCommit = multiline
        ? ((event.metaKey || event.ctrlKey) && event.key === 'Enter')
        : (event.key === 'Enter' && !isComposing)
      if (shouldCommit) {
        event.preventDefault()
        commit()
      } else if (event.key === 'Escape') {
        skipBlurRef.current = true
        setDraft(value)
        onCancel?.()
        event.currentTarget.blur()
      }
    },
  }

  return { draft, focused, setDraft, commit, reset, preventBlurOnPointerDown, fieldProps }
}
