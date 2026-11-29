import { langList, type Lang } from './config';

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

/** Build a site URL for `lang`, e.g. localizePath('ru', 'lessons') → '/ru/lessons/' (plus the base). */
export function localizePath(lang: Lang, path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return withBase(clean ? `/${lang}/${clean}/` : `/${lang}/`);
}

/** The same page in another language: '/en/lessons/x/' → '/ru/lessons/x/'. */
export function switchLangPath(pathname: string, lang: Lang): string {
  const path = BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;
  const pattern = new RegExp(`^/(${langList.join('|')})(?=/|$)`);
  return pattern.test(path) ? withBase(path.replace(pattern, `/${lang}`)) : localizePath(lang);
}
