/** Interface languages DSH plugins maintain together. */
export const KNOBS_LOCALES = ['en', 'zh', 'ja', 'de', 'es', 'fr', 'pt', 'ru'] as const

export type KnobsLocale = (typeof KNOBS_LOCALES)[number]

/** Inline feedback a knob row can show below its controls. */
export type KnobsFeedbackKey = 'loading' | 'saving' | 'unavailable' | 'readOnly' | 'saveFailed'

/** Every shared text: the feedback lines, and the panel note for settings kept in browser storage. */
export type KnobsLabelKey = KnobsFeedbackKey | 'localOnly'

export type KnobsLabelTable = Readonly<Record<KnobsLabelKey, string>>

/** Shared text in every supported language; plugins merge it into their own locale namespace. */
export const KNOBS_LABELS: Readonly<Record<KnobsLocale, KnobsLabelTable>> = {
  en: {
    loading: 'Loading settings…',
    saving: 'Saving…',
    unavailable: 'Settings are unavailable.',
    readOnly: 'This setting is read-only.',
    saveFailed: 'Couldn’t save the setting.',
    localOnly: 'Saved only in this browser or desktop app. Other devices keep their own settings.',
  },
  zh: {
    loading: '正在加载设置…',
    saving: '正在保存…',
    unavailable: '设置不可用。',
    readOnly: '此设置为只读。',
    saveFailed: '未能保存设置。',
    localOnly: '仅保存在当前浏览器或桌面端，其他设备需另行设置。',
  },
  ja: {
    loading: '設定を読み込み中…',
    saving: '保存中…',
    unavailable: '設定を利用できません。',
    readOnly: 'この設定は読み取り専用です。',
    saveFailed: '設定を保存できませんでした。',
    localOnly: 'このブラウザーまたはデスクトップアプリにのみ保存されます。他のデバイスでは個別に設定してください。',
  },
  de: {
    loading: 'Einstellungen werden geladen …',
    saving: 'Wird gespeichert …',
    unavailable: 'Einstellungen sind nicht verfügbar.',
    readOnly: 'Diese Einstellung ist schreibgeschützt.',
    saveFailed: 'Die Einstellung konnte nicht gespeichert werden.',
    localOnly: 'Nur in diesem Browser oder dieser Desktop-App gespeichert. Andere Geräte behalten ihre eigenen Einstellungen.',
  },
  es: {
    loading: 'Cargando ajustes…',
    saving: 'Guardando…',
    unavailable: 'Los ajustes no están disponibles.',
    readOnly: 'Este ajuste es de solo lectura.',
    saveFailed: 'No se pudo guardar el ajuste.',
    localOnly: 'Se guarda solo en este navegador o aplicación de escritorio. Los demás dispositivos conservan sus propios ajustes.',
  },
  fr: {
    loading: 'Chargement des paramètres…',
    saving: 'Enregistrement…',
    unavailable: 'Les paramètres sont indisponibles.',
    readOnly: 'Ce paramètre est en lecture seule.',
    saveFailed: 'Impossible d’enregistrer le paramètre.',
    localOnly: 'Enregistré uniquement dans ce navigateur ou cette application de bureau. Les autres appareils gardent leurs propres paramètres.',
  },
  pt: {
    loading: 'Carregando configurações…',
    saving: 'Salvando…',
    unavailable: 'As configurações estão indisponíveis.',
    readOnly: 'Esta configuração é somente leitura.',
    saveFailed: 'Não foi possível salvar a configuração.',
    localOnly: 'Salvo somente neste navegador ou aplicativo para computador. Outros dispositivos mantêm as próprias configurações.',
  },
  ru: {
    loading: 'Загрузка настроек…',
    saving: 'Сохранение…',
    unavailable: 'Настройки недоступны.',
    readOnly: 'Эта настройка доступна только для чтения.',
    saveFailed: 'Не удалось сохранить настройку.',
    localOnly: 'Сохраняется только в этом браузере или приложении для компьютера. На других устройствах свои настройки.',
  },
}

/**
 * Merge the shared text into a plugin's per-locale label tables.
 * Plugin entries win, so a plugin can reword any of it.
 */
export function withKnobsLabels<T extends Readonly<Record<KnobsLocale, Readonly<Record<string, string>>>>>(
  labels: T,
): { readonly [L in KnobsLocale]: KnobsLabelTable & T[L] } {
  return Object.fromEntries(
    KNOBS_LOCALES.map(locale => [locale, { ...KNOBS_LABELS[locale], ...labels[locale] }]),
  ) as { readonly [L in KnobsLocale]: KnobsLabelTable & T[L] }
}
