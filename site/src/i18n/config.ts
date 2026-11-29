// Supported languages. The first one is the default (English first).
// When adding a language, also add it to `i18n.locales` in astro.config.mjs.
export const languages = {
  en: 'English',
  ru: 'Русский',
} as const;

export type Lang = keyof typeof languages;

export const defaultLang: Lang = 'en';

export const langList = Object.keys(languages) as Lang[];

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && value in languages;
}

/** `getStaticPaths` result for pages that exist once per language. */
export function langStaticPaths() {
  return langList.map((lang) => ({ params: { lang } }));
}

/** Pick the dictionary for `lang`, falling back to the default language. */
export function pick<T>(messages: Record<Lang, T>, lang: Lang): T {
  return messages[lang] ?? messages[defaultLang];
}
