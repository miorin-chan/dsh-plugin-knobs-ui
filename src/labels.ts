/** Interface languages DSH plugins maintain together. */
export const KNOBS_LOCALES = ['en', 'zh', 'ja', 'de', 'es', 'fr', 'pt', 'ru'] as const

export type KnobsLocale = (typeof KNOBS_LOCALES)[number]

/** Inline feedback a knob row can show below its controls. */
export type KnobsFeedbackKey = 'loading' | 'saving' | 'unavailable' | 'readOnly' | 'saveFailed'

export type KnobsLabelTable = Readonly<Record<KnobsFeedbackKey, string>>

/** Feedback text in every supported language; plugins merge it into their own locale namespace. */
export const KNOBS_LABELS: Readonly<Record<KnobsLocale, KnobsLabelTable>> = {
  en: {
    loading: 'Loading settings…',
    saving: 'Saving…',
    unavailable: 'Settings are unavailable.',
    readOnly: 'This setting is read-only.',
    saveFailed: 'Couldn’t save the setting.',
  },
  zh: {
    loading: '正在加载设置…',
    saving: '正在保存…',
    unavailable: '设置不可用。',
    readOnly: '此设置为只读。',
    saveFailed: '未能保存设置。',
  },
  ja: {
    loading: '設定を読み込み中…',
    saving: '保存中…',
    unavailable: '設定を利用できません。',
    readOnly: 'この設定は読み取り専用です。',
    saveFailed: '設定を保存できませんでした。',
  },
  de: {
    loading: 'Einstellungen werden geladen …',
    saving: 'Wird gespeichert …',
    unavailable: 'Einstellungen sind nicht verfügbar.',
    readOnly: 'Diese Einstellung ist schreibgeschützt.',
    saveFailed: 'Die Einstellung konnte nicht gespeichert werden.',
  },
  es: {
    loading: 'Cargando ajustes…',
    saving: 'Guardando…',
    unavailable: 'Los ajustes no están disponibles.',
    readOnly: 'Este ajuste es de solo lectura.',
    saveFailed: 'No se pudo guardar el ajuste.',
  },
  fr: {
    loading: 'Chargement des paramètres…',
    saving: 'Enregistrement…',
    unavailable: 'Les paramètres sont indisponibles.',
    readOnly: 'Ce paramètre est en lecture seule.',
    saveFailed: 'Impossible d’enregistrer le paramètre.',
  },
  pt: {
    loading: 'Carregando configurações…',
    saving: 'Salvando…',
    unavailable: 'As configurações estão indisponíveis.',
    readOnly: 'Esta configuração é somente leitura.',
    saveFailed: 'Não foi possível salvar a configuração.',
  },
  ru: {
    loading: 'Загрузка настроек…',
    saving: 'Сохранение…',
    unavailable: 'Настройки недоступны.',
    readOnly: 'Эта настройка доступна только для чтения.',
    saveFailed: 'Не удалось сохранить настройку.',
  },
}

/**
 * Merge the feedback text into a plugin's per-locale label tables.
 * Plugin entries win, so a plugin can reword any feedback line.
 */
export function withKnobsLabels<T extends Readonly<Record<KnobsLocale, Readonly<Record<string, string>>>>>(
  labels: T,
): { readonly [L in KnobsLocale]: KnobsLabelTable & T[L] } {
  return Object.fromEntries(
    KNOBS_LOCALES.map(locale => [locale, { ...KNOBS_LABELS[locale], ...labels[locale] }]),
  ) as { readonly [L in KnobsLocale]: KnobsLabelTable & T[L] }
}
