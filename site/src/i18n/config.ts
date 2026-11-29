// Supported languages. The first one is the default (English first).
// English has no URL prefix (/lessons/…); every other language does (/ru/lessons/…).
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

/**
 * Route parameter for `src/pages/[...lang]/`: the default language has no prefix (English at /lessons/),
 * the others do (/ru/lessons/). `undefined` makes the rest parameter empty.
 */
export function langParam(lang: Lang): string | undefined {
  return lang === defaultLang ? undefined : lang;
}

/** The language of the current page from its `[...lang]` parameter. */
export function langFromParams(params: { lang?: string }): Lang {
  return isLang(params.lang) ? params.lang : defaultLang;
}

/** `getStaticPaths` result for pages that exist once per language. */
export function langStaticPaths() {
  return langList.map((lang) => ({ params: { lang: langParam(lang) } }));
}

/** Pick the dictionary for `lang`, falling back to the default language. */
export function pick<T>(messages: Record<Lang, T>, lang: Lang): T {
  return messages[lang] ?? messages[defaultLang];
}
