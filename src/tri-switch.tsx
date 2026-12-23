// Three-position switch for a setting that stands for a group of switches. DSH has no such control.
// The track, thumb, colors, focus ring and disabled dimming are adapted from its native `Switch`, and the dash
// on the middle thumb from its indeterminate `Checkbox`, in @deepseek-ai/dsh-client-ui-primitives@0.3.0-rc.3
// (`src/client/Switch.tsx`, `Switch.module.css`). Copyright (c) 2026 DeepSeek, MIT. See THIRD-PARTY-NOTICES.md.
//
// The switch is one focus stop with checkbox semantics, because `aria-checked="mixed"` is defined for
// checkboxes and not for switches.

import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { attributeSelector } from './styles.js'

/** An end of the switch; the only positions a user can ask for. */
export type KnobTriSwitchTarget = 'off' | 'on'
/** What the switch shows; `mixed` means that part of the group is on. */
export type KnobTriSwitchState = KnobTriSwitchTarget | 'mixed'

export interface KnobTriSwitchProps {
  /** Consumer identity, usually the package name; the same value goes to `knobTriSwitchCss`. */
  readonly scope: string
  readonly state: KnobTriSwitchState
  /** Accessible name. */
  readonly label: string
  /** Id of an element that describes the current state in words. */
  readonly describedBy?: string
  readonly disabled?: boolean
  /** The request in flight. The switch waits at this end, ignores input and stays focusable. */
  readonly pendingTarget?: KnobTriSwitchTarget
  readonly autoFocus?: boolean
  readonly onTarget: (target: KnobTriSwitchTarget) => void
  /**
   * Called when a drag ends, before `onTarget`, with the event time until which a pointer click still belongs
   * to that drag. The switch ignores such a click itself. A host that replaces the switch in `onTarget`,
   * or puts it inside another clickable element, uses the time to ignore the click there.
   */
  readonly onDragEnd?: (ignoreClicksUntil: number) => void
}

/** Thumb travel between two neighboring positions, equal to the native switch's whole travel. */
const STEP_PX = 16
const DRAG_SLOP_PX = 3
const MIXED_COMMIT_PX = 6
/** Some browsers send no click after a drag, so the wait for one has to end by itself. */
const DRAG_CLICK_WINDOW_MS = 300

const POSITION: Readonly<Record<KnobTriSwitchState, number>> = { off: 0, mixed: 0.5, on: 1 }

const KEY_TARGET: ReadonlyMap<string, KnobTriSwitchTarget> = new Map([
  ['ArrowLeft', 'off'],
  ['Home', 'off'],
  ['ArrowRight', 'on'],
  ['End', 'on'],
])

function pulledPosition(state: KnobTriSwitchState, deltaX: number): number {
  return Math.min(1, Math.max(0, POSITION[state] + deltaX / (2 * STEP_PX)))
}

/** From an end the thumb snaps to the nearer end; from the middle it follows a deliberate pull. */
function dragTarget(state: KnobTriSwitchState, deltaX: number): KnobTriSwitchTarget | undefined {
  if (state !== 'mixed') return pulledPosition(state, deltaX) >= 0.5 ? 'on' : 'off'
  if (Math.abs(deltaX) < MIXED_COMMIT_PX) return undefined
  return deltaX > 0 ? 'on' : 'off'
}

function activationTarget(state: KnobTriSwitchState): KnobTriSwitchTarget {
  return state === 'on' ? 'off' : 'on'
}

interface Press {
  readonly pointerId: number
  readonly startX: number
  readonly dragging: boolean
}

/** Switch with the positions off, partly on and on; a user chooses between the two ends. */
export function KnobTriSwitch({
  scope,
  state,
  label,
  describedBy,
  disabled = false,
  pendingTarget,
  autoFocus,
  onTarget,
  onDragEnd,
}: KnobTriSwitchProps) {
  const [dragPosition, setDragPosition] = useState<number>()
  const press = useRef<Press | undefined>(undefined)
  const ignoreClicksUntil = useRef(0)
  const pending = pendingTarget !== undefined
  const inert = disabled || pending
  const shown = pendingTarget ?? state

  function commit(target: KnobTriSwitchTarget | undefined): void {
    if (inert || target === undefined || target === state) return
    onTarget(target)
  }

  function reset(): void {
    press.current = undefined
    setDragPosition(undefined)
  }

  function pressOf(event: ReactPointerEvent<HTMLButtonElement>): Press | undefined {
    return press.current?.pointerId === event.pointerId ? press.current : undefined
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (inert || event.button !== 0 || press.current !== undefined) return
    ignoreClicksUntil.current = 0
    press.current = { pointerId: event.pointerId, startX: event.clientX, dragging: false }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>): void {
    const current = pressOf(event)
    if (current === undefined) return
    const deltaX = event.clientX - current.startX
    if (!current.dragging && Math.abs(deltaX) <= DRAG_SLOP_PX) return
    press.current = { ...current, dragging: true }
    setDragPosition(pulledPosition(state, deltaX))
  }

  function onPointerUp(event: ReactPointerEvent<HTMLButtonElement>): void {
    const current = pressOf(event)
    if (current === undefined) return
    reset()
    if (!current.dragging) return
    ignoreClicksUntil.current = event.timeStamp + DRAG_CLICK_WINDOW_MS
    onDragEnd?.(ignoreClicksUntil.current)
    commit(dragTarget(state, event.clientX - current.startX))
  }

  function onPointerEnd(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (pressOf(event) !== undefined) reset()
  }

  function onClick(event: ReactMouseEvent<HTMLButtonElement>): void {
    // Keyboard and assistive activation report `detail === 0`; pointer clicks report the click count.
    if (event.detail === 0) {
      commit(activationTarget(state))
      return
    }
    if (event.timeStamp < ignoreClicksUntil.current) {
      ignoreClicksUntil.current = 0
      return
    }
    if (state !== 'mixed') {
      commit(activationTarget(state))
      return
    }
    const box = event.currentTarget.getBoundingClientRect()
    commit(event.clientX < box.left + box.width / 2 ? 'off' : 'on')
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>): void {
    const target = KEY_TARGET.get(event.key)
    if (inert || target === undefined) return
    event.preventDefault()
    commit(target)
  }

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={shown === 'mixed' ? 'mixed' : shown === 'on'}
      aria-label={label}
      aria-describedby={describedBy}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      disabled={disabled && !pending}
      autoFocus={autoFocus}
      style={{ '--knobs-tri-pos': String(dragPosition ?? POSITION[shown]) } as CSSProperties}
      data-knobs-tri-switch={scope}
      data-state={shown}
      data-dragging={dragPosition !== undefined ? '' : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span className="knobs-tri-fill" aria-hidden="true" />
      <span className="knobs-tri-stop" aria-hidden="true" />
      <span className="knobs-tri-thumb" aria-hidden="true" />
    </button>
  )
}

/**
 * CSS for the three-position switches of `scope`. It is separate from `knobsCss`, so panels without such a switch
 * do not carry it. Mount it once near the switches, or pass it to the `styles` of a `KnobsPanel`.
 */
export function knobTriSwitchCss(scope: string): string {
  const s = attributeSelector('data-knobs-tri-switch', scope)
  return `
/* The native Switch's 20px capsule, 16px thumb and 16px step, with one more position in the middle. */
${s} {
  box-sizing: border-box;
  position: relative;
  flex: 0 0 auto;
  display: block;
  width: ${2 * STEP_PX + 20}px;
  height: 20px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-border-l3);
  cursor: pointer;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
${s} > .knobs-tri-fill {
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(20px + var(--knobs-tri-pos) * ${2 * STEP_PX}px);
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-brand-primary);
  opacity: clamp(0, calc(var(--knobs-tri-pos) * 6), 1);
  pointer-events: none;
  transition: width 140ms ease, opacity 140ms ease;
}
${s} > .knobs-tri-stop {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 4px;
  height: 4px;
  margin: -2px 0 0 -2px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-switch-thumb);
  opacity: 0.55;
  pointer-events: none;
  transition: opacity 140ms ease;
}
${s}[data-state='on'] > .knobs-tri-stop {
  background: var(--dsw-alias-label-primary-foreground);
  opacity: 0.4;
}
${s}[data-state='mixed'] > .knobs-tri-stop,
${s}[data-dragging] > .knobs-tri-stop {
  opacity: 0;
}
${s} > .knobs-tri-thumb {
  position: absolute;
  top: 2px;
  left: calc(2px + var(--knobs-tri-pos) * ${2 * STEP_PX}px);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-switch-thumb);
  pointer-events: none;
  transition: left 140ms ease, background-color 140ms ease;
}
${s}[data-state='on'] > .knobs-tri-thumb,
${s}[data-state='mixed'] > .knobs-tri-thumb {
  background: var(--dsw-alias-label-primary-foreground);
}
/* The middle thumb carries the native Checkbox's indeterminate dash. */
${s} > .knobs-tri-thumb::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 2px;
  margin: -1px 0 0 -3px;
  border-radius: 1px;
  background: var(--dsw-alias-brand-primary);
  opacity: 0;
  transition: opacity 140ms ease;
}
${s}[data-state='mixed'] > .knobs-tri-thumb::after {
  opacity: 1;
}
${s}[data-dragging] {
  cursor: grabbing;
}
${s}[data-dragging] > .knobs-tri-fill,
${s}[data-dragging] > .knobs-tri-thumb {
  transition: none;
}
${s}[aria-busy] {
  cursor: progress;
}
${s}:disabled {
  cursor: default;
  opacity: 0.5;
}
${s}:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  ${s} > .knobs-tri-fill,
  ${s} > .knobs-tri-stop,
  ${s} > .knobs-tri-thumb,
  ${s} > .knobs-tri-thumb::after {
    transition: none;
  }
}
`
}
