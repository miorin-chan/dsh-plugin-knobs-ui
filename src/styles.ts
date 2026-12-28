/**
 * Style sheet for one consumer's knob panels.
 *
 * Every selector starts at the panel root carrying `data-knobs-scope`, so the copy of this package
 * inlined into one plugin never restyles another plugin's panels, whatever version that plugin bundles.
 * Values follow the workspace settings panel style guide (tools/new-dsh-plugin/README.md).
 */

const cache = new Map<string, string>()

/** `[name="value"]` with `value` escaped for a double-quoted CSS string. */
export function attributeSelector(name: string, value: string): string {
  const escaped = value.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\a ')
  return `[${name}="${escaped}"]`
}

/** Attribute selector for the panels of a consumer scope. */
export function knobsScopeSelector(scope: string): string {
  return attributeSelector('data-knobs-scope', scope)
}

/** CSS for the panels of `scope`; identical scopes share one cached string. */
export function knobsCss(scope: string): string {
  const cached = cache.get(scope)
  if (cached !== undefined) return cached
  const s = knobsScopeSelector(scope)
  const nested = `[data-dsh-aggregate-member] ${s}`
  const css = `
${s} {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding-block: 12px 8px;
  container-type: inline-size;
  color: var(--dsw-alias-label-primary);
}
/* The first and last rows bring 4px of their own, a heading or note none. Both ends of a panel thus keep 12px.
   Between two panels the plugin sets the distance. */
${s}:not(:has(> .knobs-head, > .knobs-note)) { padding-top: 8px; }
${s}:is([data-knobs-scope] ~ *) { padding-top: 0; }
${s}:has(~ [data-knobs-scope]) { padding-bottom: 0; }
${s} .knobs-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
${s} .knobs-head[data-knobs-has-action] {
  align-items: center;
  justify-content: space-between;
}
${s} .knobs-heading {
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
${s} .knobs-note {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  overflow-wrap: anywhere;
}
/* Read as the heading's second line, 3px apart like a row's title and description. */
${s} .knobs-head + .knobs-note { margin-top: -5px; }
${s} .knobs-list {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
${s} .knobs-item + .knobs-item {
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}
${s} .knobs-row {
  display: flex;
  align-items: center;
  gap: 10px 12px;
  min-width: 0;
  padding: 12px 0;
}
${s} .knobs-row[data-knobs-align='start'] {
  align-items: flex-start;
}
${s} .knobs-item:first-child > .knobs-row {
  padding-top: 4px;
}
${s} .knobs-item:last-child > .knobs-row:last-child {
  padding-bottom: 4px;
}
${s} .knobs-row:has(+ .knobs-below) {
  padding-bottom: 8px;
}
${s} .knobs-below {
  min-width: 0;
  padding-bottom: 12px;
}
${s} .knobs-below:has(+ .knobs-feedback) {
  padding-bottom: 4px;
}
${s} .knobs-item:last-child > .knobs-below:last-child {
  padding-bottom: 4px;
}
${s} .knobs-item:where(:has(> .knobs-row > .knobs-icon)) > .knobs-below,
${s} .knobs-item:where(:has(> .knobs-row > .knobs-icon)) > .knobs-below + .knobs-feedback {
  padding-inline-start: 32px;
}
${s} .knobs-textarea {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-height: 76px;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
  font-size: 12.5px;
  line-height: 1.55;
  resize: vertical;
}
${s} .knobs-textarea[data-knobs-tall] {
  min-height: 132px;
}
${s} .knobs-textarea[aria-invalid='true'] {
  border-color: var(--dsw-alias-state-error-primary);
}
${s} .knobs-textarea:disabled {
  opacity: 0.6;
  cursor: default;
}
${s} .knobs-textarea:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
@media (hover: hover) {
  ${s} .knobs-textarea:hover:not(:disabled):not(:focus-visible):not([aria-invalid='true']) {
    border-color: var(--dsw-alias-border-l3);
  }
}
${s} .knobs-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  align-self: flex-start;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
}
${s} .knobs-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
${s} .knobs-title-line {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
${s} .knobs-title-line > :not(.knobs-title) {
  flex: none;
}
${s} .knobs-title {
  font-size: 13.5px;
  line-height: 20px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
${s} .knobs-title:is(label, [data-knobs-toggle]) {
  cursor: pointer;
}
${s} .knobs-desc {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary);
  overflow-wrap: anywhere;
}
${s} .knobs-preview {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
${s} .knobs-preview[role='alert'] {
  color: var(--dsw-alias-state-error-primary);
}
${s} .knobs-input-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-width: 0;
}
${s} .knobs-input-group > :has(input[aria-invalid='true']) {
  border-color: var(--dsw-alias-state-error-primary);
}
${s} .knobs-reset-button {
  width: 32px;
  height: 32px;
  padding: 0;
  flex: none;
}
${s} .knobs-reset-button svg {
  width: 14px;
  height: 14px;
}
${s} .knobs-control {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  margin-inline-start: 4px;
}
${s} .knobs-control > * {
  max-width: 100%;
}
${s} .knobs-feedback {
  margin: 4px 0 0;
  padding: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
${s} .knobs-item:not(:last-child) > .knobs-feedback {
  margin-bottom: 12px;
}
${s} .knobs-feedback[role='alert'] {
  color: var(--dsw-alias-state-error-primary);
}
/* Danger outline follows .danger in @deepseek-ai/dsh-client-ui-plugin-manager@0.2.2-rc.5,
   src/client/PluginManagerPage.module.css. */
${s} .knobs-danger {
  color: var(--dsw-alias-state-error-primary);
  --dsh-button-outline-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
  --dsw-alias-interactive-bg-hover: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
}
@media (hover: hover) {
  ${s} .knobs-danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
  }
}
${s} .knobs-link-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px) var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
${s} .knobs-link-button:active {
  background: var(--dsw-alias-interactive-bg-active);
}
@media (hover: hover) {
  ${s} .knobs-link-button:hover {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}
${s} .knobs-link-button:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
@media (pointer: coarse) {
  ${s} input,
  ${s} .knobs-textarea {
    font-size: 16px;
  }
}
@container (max-width: 440px) {
  ${s} .knobs-row {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  ${s} .knobs-copy {
    flex: 1 1 calc(100% - 32px);
  }
  ${s} .knobs-control {
    width: 100%;
    box-sizing: border-box;
    margin-inline-start: 0;
    padding-inline-start: 32px;
  }
}
@container (max-width: 520px) {
  ${s} .knobs-row[data-knobs-wrap='wide'] {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  ${s} .knobs-row[data-knobs-wrap='wide'] > .knobs-copy {
    flex: 1 1 calc(100% - 32px);
  }
  ${s} .knobs-row[data-knobs-wrap='wide'] > .knobs-control {
    width: 100%;
    box-sizing: border-box;
    margin-inline-start: 0;
    padding-inline-start: 32px;
  }
}
@container (max-width: 520px) {
  ${s} .knobs-row:not(:has(> .knobs-icon)) > .knobs-control {
    padding-inline-start: 0;
  }
  ${s} .knobs-item > .knobs-below,
  ${s} .knobs-item > .knobs-below + .knobs-feedback {
    padding-inline-start: 0;
  }
}
/* The surrounding list spaces its members itself. */
${nested} { padding-block: 0; }
${nested} .knobs-head:not([data-knobs-keep-heading]) { display: none; }
${nested} .knobs-head:not([data-knobs-keep-heading]) + .knobs-note { margin-top: 0; }
${nested} .knobs-heading { font-size: 12px; line-height: 16px; font-weight: 600; color: var(--dsw-alias-label-secondary); }
${nested} .knobs-item + .knobs-item { border-top: 0; }
${nested} .knobs-row { gap: 8px 12px; padding: 6px 0; }
${nested} .knobs-row:has(+ .knobs-below) { padding-bottom: 6px; }
${nested} .knobs-below { padding-inline-start: 0; padding-bottom: 6px; }
${nested} .knobs-below + .knobs-feedback { padding-inline-start: 0; }
${nested} .knobs-icon { display: none; }
${nested} .knobs-title { font-size: 12.5px; line-height: 18px; font-weight: 450; color: var(--dsw-alias-label-secondary); }
${nested} .knobs-note, ${nested} .knobs-desc, ${nested} .knobs-preview, ${nested} .knobs-feedback { font-size: 11.5px; line-height: 16px; }
${nested} .knobs-control [role='switch'] { transform: scale(0.88); opacity: 0.85; }
${nested} .knobs-control [role='tablist'] > button[role='tab'] { height: 22px; padding: 0 10px; font-size: 12px; line-height: 18px; }
${nested} .knobs-control :has(> input), ${nested} .knobs-reset-button { height: 28px; }
${nested} .knobs-reset-button { width: 28px; }
${nested} .knobs-control input { font-size: 12.5px; line-height: 18px; }
@media (pointer: coarse) {
  ${nested} .knobs-control input { font-size: 16px; }
}
@container (max-width: 520px) {
  ${nested} .knobs-row > .knobs-control { padding-inline-start: 0; }
}
`
  cache.set(scope, css)
  return css
}
