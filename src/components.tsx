import type { HTMLAttributes, ReactNode } from 'react'
import { knobsCss } from './styles.js'

function classes(...names: readonly (string | undefined)[]): string {
  return names.filter(name => name !== undefined && name !== '').join(' ')
}

export interface KnobsPanelProps extends HTMLAttributes<HTMLDivElement> {
  /** Consumer identity, usually the package name; scopes the panel's styles. */
  readonly scope: string
  /** Section heading on the standalone detail page; hidden inside aggregate bundles. */
  readonly heading?: ReactNode
  readonly children?: ReactNode
}

/** Root of a plugin's knob section: scoped styles, the optional heading, and the row list. */
export function KnobsPanel({ scope, heading, children, className, ...rest }: KnobsPanelProps) {
  return (
    <div {...rest} className={classes('knobs-panel', className)} data-knobs-scope={scope}>
      <style>{knobsCss(scope)}</style>
      {heading !== undefined && (
        <div className="knobs-head">
          <h4 className="knobs-heading">{heading}</h4>
        </div>
      )}
      <div className="knobs-list">{children}</div>
    </div>
  )
}

/** One inline feedback line under a row. */
export interface KnobFeedback {
  /** Element id; the control column references it through `aria-describedby`. */
  readonly id: string
  readonly text: ReactNode
  readonly tone?: 'status' | 'alert'
}

export interface KnobRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Optional 16 px outline icon; the row reserves a 20 × 20 frame for it. */
  readonly icon?: ReactNode
  readonly title: ReactNode
  /** Render the title as a `<label>` for this control id. */
  readonly titleFor?: string
  /** Make the title text act on the control, such as toggling a native `Switch`. */
  readonly onTitleClick?: () => void
  /**
   * Content right after the title, typically a native `StateDot` while a write is in flight.
   * Pass it, even as `false`, to keep the title in a shared line; without it the title spans the copy column,
   * so a clickable title covers the full width.
   */
  readonly indicator?: ReactNode
  readonly description?: ReactNode
  /** Element id for the description, so a control can reference it through `aria-describedby`. */
  readonly descriptionId?: string
  /** The native control or controls; they never shrink. */
  readonly control?: ReactNode
  readonly feedback?: KnobFeedback
  /**
   * Narrow-container breakpoint: `compact` folds at 440 px, `wide` at 520 px for segmented controls
   * and inputs.
   */
  readonly wrap?: 'compact' | 'wide'
}

/** One knob: icon, title, description, control column, and the inline feedback line. */
export function KnobRow({
  icon,
  title,
  titleFor,
  onTitleClick,
  indicator,
  description,
  descriptionId,
  control,
  feedback,
  wrap = 'compact',
  className,
  ...rest
}: KnobRowProps) {
  const titleElement = titleFor !== undefined
    ? <label className="knobs-title" htmlFor={titleFor}>{title}</label>
    : onTitleClick !== undefined
      ? <span className="knobs-title" data-knobs-toggle="" onClick={onTitleClick}>{title}</span>
      : <span className="knobs-title">{title}</span>
  return (
    <div className="knobs-item">
      <div {...rest} className={classes('knobs-row', className)} data-knobs-wrap={wrap === 'wide' ? 'wide' : undefined}>
        {icon !== undefined && <span className="knobs-icon" aria-hidden="true">{icon}</span>}
        <div className="knobs-copy">
          {indicator === undefined
            ? titleElement
            : (
                <div className="knobs-title-line">
                  {titleElement}
                  {indicator}
                </div>
              )}
          {description !== undefined && <p id={descriptionId} className="knobs-desc">{description}</p>}
        </div>
        {control !== undefined && (
          <div className="knobs-control" aria-describedby={feedback?.id}>
            {control}
          </div>
        )}
      </div>
      {feedback !== undefined && (
        <p id={feedback.id} className="knobs-feedback" role={feedback.tone ?? 'status'}>
          {feedback.text}
        </p>
      )}
    </div>
  )
}

/** Class for a native outline `Button` that performs a destructive action. */
export const KNOBS_DANGER_CLASS = 'knobs-danger'
