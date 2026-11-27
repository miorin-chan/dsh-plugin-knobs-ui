/**
 * Style sheet for one consumer's knob panels.
 *
 * Every selector starts at the panel root carrying `data-knobs-scope`, so the copy of this package
 * inlined into one plugin never restyles another plugin's panels, whatever version that plugin bundles.
 * Values follow the workspace settings panel style guide (tools/new-dsh-plugin/README.md).
 */

const cache = new Map<string, string>()

/** Attribute selector for a consumer scope, escaped for a double-quoted CSS string. */
export function knobsScopeSelector(scope: string): string {
  const escaped = scope.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\a ')
  return `[data-knobs-scope="${escaped}"]`
}

/** CSS for the panels of `scope`; identical scopes share one cached string. */
export function knobsCss(scope: string): string {
  const cached = cache.get(scope)
  if (cached !== undefined) return cached
  const s = knobsScopeSelector(scope)
  const css = `
${s} {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  container-type: inline-size;
  color: var(--dsw-alias-label-primary);
}
[data-dsh-aggregate-member] ${s} .knobs-head {
  display: none;
}
${s} .knobs-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
${s} .knobs-heading {
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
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
${s} .knobs-item:first-child > .knobs-row {
  padding-top: 4px;
}
${s} .knobs-item:last-child > .knobs-row:last-child {
  padding-bottom: 4px;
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
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
}
@media (hover: hover) {
  ${s} .knobs-danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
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
}
`
  cache.set(scope, css)
  return css
}
