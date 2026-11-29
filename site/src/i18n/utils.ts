import { defaultLang, langList, type Lang } from './config';

/** Path (without language) of the daily keyboard workout lesson. */
export const WORKOUT_PATH = 'lessons/level-0/08-daily-keyboard-workout';

/**
 * Where the site lives: '' locally, '/learn-piano' on GitHub Pages (set by the BASE_PATH env variable at build time).
 * Every internal URL starts with it.
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** A root-relative path inside the site, with the base in front: withBase('/favicon.svg') → '/learn-piano/favicon.svg'. */
export function withBase(path: string): string {
  return `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Build a site URL for `lang` (plus the base). English has no language prefix:
 * localizePath('en', 'lessons') → '/lessons/', localizePath('ru', 'lessons') → '/ru/lessons/'.
 */
export function localizePath(lang: Lang, path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const prefix = lang === defaultLang ? '' : `/${lang}`;
  return withBase(clean ? `${prefix}/${clean}/` : `${prefix}/`);
}

/** The same page in another language: '/lessons/x/' ↔ '/ru/lessons/x/'. */
export function switchLangPath(pathname: string, lang: Lang): string {
  const path = BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;
  const prefixed = langList.filter((l) => l !== defaultLang);
  const withoutLang = path.replace(new RegExp(`^/(${prefixed.join('|')})(?=/|$)`), '') || '/';
  return localizePath(lang, withoutLang);
}
