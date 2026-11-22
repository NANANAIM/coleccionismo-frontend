export const supportedLanguages = ['es', 'en'] as const;
export type Language = (typeof supportedLanguages)[number];

/** Español primero: el lanzamiento empieza en Venezuela (CLAUDE.md). */
export const defaultLanguage: Language = 'es';

function isLanguage(value: string): value is Language {
  return (supportedLanguages as readonly string[]).includes(value);
}

/**
 * Elige el idioma de la app: el primero de los idiomas preferidos del
 * dispositivo que la app tenga ("es-VE" → "es"), o español si ninguno.
 */
export function resolveLanguage(
  deviceLanguageCodes: readonly (string | null)[],
): Language {
  for (const code of deviceLanguageCodes) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    if (base && isLanguage(base)) return base;
  }
  return defaultLanguage;
}
