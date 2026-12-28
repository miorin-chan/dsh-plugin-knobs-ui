import { forwardRef, type HTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { knobsCss } from './styles.js'

function classes(...names: readonly (string | undefined)[]): string {
  return names.filter(name => name !== undefined && name !== '').join(' ')
}

/** One inline feedback line under a row or panel. */
export interface KnobFeedback {
  /** Element id; row controls reference it through `aria-describedby`. */
  readonly id?: string
  readonly text: ReactNode
  readonly tone?: 'status' | 'alert'
}

type DataAttributes = { readonly [key: `data-${string}`]: string | number | boolean | undefined }

export interface KnobsPanelProps extends HTMLAttributes<HTMLDivElement>, DataAttributes {
  /** Consumer identity, usually the package name; scopes the panel's styles. */
  readonly scope: string
  /** Section heading on the standalone detail page; hidden inside aggregate bundles unless kept explicitly. */
  readonly heading?: ReactNode
  /** Trailing action aligned with the section heading. */
  readonly headingAction?: ReactNode
  /** Keep the section heading visible inside aggregate bundles, such as sub-sections of a multi-section panel. */
  readonly keepHeadingInAggregate?: boolean
  /** Quiet line above the list about the whole panel, such as where its settings are saved. */
  readonly note?: ReactNode
  /** Extra scoped CSS appended to the single `<style>` element of the panel. */
  readonly styles?: string
  /** Panel-level inline feedback rendered at the end of the list. */
  readonly feedback?: KnobFeedback
  /** Content rendered after the list, such as a portaled `Modal`. */
  readonly after?: ReactNode
  readonly children?: ReactNode
}

/** Root of a plugin's knob section: scoped styles, optional heading, row list, and trailing nodes. */
export function KnobsPanel({
  scope,
  heading,
  headingAction,
  keepHeadingInAggregate,
  note,
  styles,
  feedback,
  after,
  children,
  className,
  ...rest
}: KnobsPanelProps) {
  const sheet = styles !== undefined && styles !== '' ? `${knobsCss(scope)}\n${styles}` : knobsCss(scope)
  return (
    <div {...rest} className={classes('knobs-panel', className)} data-knobs-scope={scope}>
      <style>{sheet}</style>
      {heading !== undefined && (
        <div
          className="knobs-head"
          data-knobs-has-action={headingAction !== undefined ? '' : undefined}
          data-knobs-keep-heading={keepHeadingInAggregate ? '' : undefined}
        >
          <h4 className="knobs-heading">{heading}</h4>
          {headingAction}
        </div>
      )}
      {note !== undefined && <p className="knobs-note">{note}</p>}
      <div className="knobs-list">
        {children}
        {feedback !== undefined && (
          <p id={feedback.id} className="knobs-feedback" role={feedback.tone ?? 'status'}>
            {feedback.text}
          </p>
        )}
      </div>
      {after}
    </div>
  )
}

export interface KnobItemProps extends HTMLAttributes<HTMLDivElement>, DataAttributes {
  readonly children?: ReactNode
}

/** One item wrapper inside `KnobsPanel`, so custom rows share dividers and edge padding. */
export function KnobItem({ children, className, ...rest }: KnobItemProps) {
  return (
    <div {...rest} className={classes('knobs-item', className)}>
      {children}
    </div>
  )
}

export interface KnobRowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'>, DataAttributes {
  /** Optional 16 px outline icon; the row reserves a 20 × 20 frame for it. */
  readonly icon?: ReactNode
  readonly title: ReactNode
  /** Render the title as a `<label>` for this control id. */
  readonly titleFor?: string
  /** Make the title text act on the control, such as toggling a native `Switch`. */
  readonly onTitleClick?: () => void
  /**
   * Content right after the title, typically a native `StateDot` or `Tag`.
   * Pass it, even as `false`, to keep the title in a shared line; without it the title spans the copy column,
   * so a clickable title covers the full width.
   */
  readonly indicator?: ReactNode
  readonly description?: ReactNode
  /** Element id for the description, so a control can reference it through `aria-describedby`. */
  readonly descriptionId?: string
  /** Extra content under the description inside the copy column, such as a live preview line. */
  readonly extraCopy?: ReactNode
  /** The native control or controls; they never shrink. */
  readonly control?: ReactNode
  readonly feedback?: KnobFeedback
  /** Vertical alignment of row columns (defaults to `start` when `below` is present, else `center`). */
  readonly align?: 'center' | 'start'
  /** Full-width content rendered below the row header inside the same item, such as a `KnobTextarea`. */
  readonly below?: ReactNode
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
  extraCopy,
  control,
  feedback,
  align,
  below,
  wrap = 'compact',
  className,
  ...rest
}: KnobRowProps) {
  const effectiveAlign = align ?? (below !== undefined ? 'start' : 'center')
  const titleElement = titleFor !== undefined
    ? <label className="knobs-title" htmlFor={titleFor}>{title}</label>
    : onTitleClick !== undefined
      ? <span className="knobs-title" data-knobs-toggle="" onClick={onTitleClick}>{title}</span>
      : <span className="knobs-title">{title}</span>
  return (
    <KnobItem>
      <div
        {...rest}
        className={classes('knobs-row', className)}
        data-knobs-align={effectiveAlign === 'start' ? 'start' : undefined}
        data-knobs-wrap={wrap === 'wide' ? 'wide' : undefined}
      >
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
          {extraCopy}
        </div>
        {control !== undefined && (
          <div className="knobs-control" aria-describedby={feedback?.id}>
            {control}
          </div>
        )}
      </div>
      {below !== undefined && <div className="knobs-below">{below}</div>}
      {feedback !== undefined && (
        <p id={feedback.id} className="knobs-feedback" role={feedback.tone ?? 'status'}>
          {feedback.text}
        </p>
      )}
    </KnobItem>
  )
}

export interface KnobTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, DataAttributes {
  /** Use a taller minimum height (132 px instead of 76 px) for longer templates or JSON blocks. */
  readonly tall?: boolean
}

/** Class for a multi-line `<textarea>` styled to match native DSH `Input`. */
export const KNOBS_TEXTAREA_CLASS = 'knobs-textarea'

/** Multi-line `<textarea>` styled to match native DSH `Input` borders, focus ring, and coarse-pointer sizing. */
export const KnobTextarea = forwardRef<HTMLTextAreaElement, KnobTextareaProps>(function KnobTextarea(
  { tall, className, ...rest },
  ref,
) {
  return (
    <textarea
      {...rest}
      ref={ref}
      className={classes(KNOBS_TEXTAREA_CLASS, className)}
      data-knobs-tall={tall ? '' : undefined}
    />
  )
})

/** Class for a native outline `Button` that performs a destructive action. */
export const KNOBS_DANGER_CLASS = 'knobs-danger'
/** Class for an `<a>` link styled like a native outline `Button` (`sm`). */
export const KNOBS_LINK_BUTTON_CLASS = 'knobs-link-button'
/** Class for a secondary live preview line inside a knob row's copy column. */
export const KNOBS_PREVIEW_CLASS = 'knobs-preview'
/** Class for a single-line `Input` and its companion reset `Button` inside a knob row's control column. */
export const KNOBS_INPUT_GROUP_CLASS = 'knobs-input-group'

/** Props that turn a native `Button` into the shared icon-only reset button. */
export interface KnobResetButtonProps {
  readonly variant: 'outline'
  readonly size: 'sm'
  readonly className: string
  readonly title: string
  readonly 'aria-label': string
}

/**
 * Props for a native `Button` that resets one setting; pass `IconRefreshOutlineRegular` as its `icon`.
 * The button shows no text, so `label` becomes the tooltip and the accessible name.
 * When `label` does not name the setting itself, pass the row title as `subject`
 * so assistive technology can tell several reset buttons apart.
 */
export function knobResetButtonProps(label: string, subject?: string): KnobResetButtonProps {
  return {
    variant: 'outline',
    size: 'sm',
    className: 'knobs-reset-button',
    title: label,
    'aria-label': subject === undefined ? label : `${label} · ${subject}`,
  }
}
