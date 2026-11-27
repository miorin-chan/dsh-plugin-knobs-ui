import { useState } from 'react'
import type { KnobsFeedbackKey } from './labels.js'

/** Load state of the configuration a knob edits, matching the host's config form status. */
export type KnobsSourceStatus = 'loading' | 'ready' | 'unavailable'

export interface KnobsFeedbackState {
  readonly status: KnobsSourceStatus
  readonly writable: boolean
  readonly saving: boolean
  readonly failed: boolean
}

/**
 * Pick the one feedback line a knob row shows, or `undefined` when it stays silent.
 * An in-flight save outranks a past failure, which outranks the source's own state.
 */
export function knobsFeedbackKey({ status, writable, saving, failed }: KnobsFeedbackState): KnobsFeedbackKey | undefined {
  if (saving) return 'saving'
  if (failed) return 'saveFailed'
  if (status === 'loading') return 'loading'
  if (status === 'unavailable') return 'unavailable'
  if (!writable) return 'readOnly'
  return undefined
}

/** Failures interrupt assistive technology; the other lines are polite status updates. */
export function knobsFeedbackTone(key: KnobsFeedbackKey): 'status' | 'alert' {
  return key === 'saveFailed' ? 'alert' : 'status'
}

export interface KnobSave<T> {
  /** The value being written, shown optimistically until the save settles. */
  readonly pending: T | undefined
  /** Whether the last save reported failure or threw. */
  readonly failed: boolean
  /** Start a save unless one is already in flight. */
  readonly commit: (next: T) => Promise<void>
}

/**
 * Track one knob's save: the optimistic value, the failure flag, and a single in-flight write.
 * @param save - writes the value and resolves `true` on success.
 */
export function useKnobSave<T>(save: (next: T) => Promise<boolean>): KnobSave<T> {
  const [pending, setPending] = useState<T | undefined>(undefined)
  const [failed, setFailed] = useState(false)

  async function commit(next: T): Promise<void> {
    if (pending !== undefined) return
    setPending(() => next)
    setFailed(false)
    try {
      setFailed(!await save(next))
    } catch {
      setFailed(true)
    } finally {
      setPending(undefined)
    }
  }

  return { pending, failed, commit }
}
