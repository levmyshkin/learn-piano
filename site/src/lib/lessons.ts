import { getCollection, type CollectionEntry } from 'astro:content';
import { defaultLang, isLang, type Lang } from '@/i18n/config';

export interface Lesson {
  /** Path without the language, e.g. "level-0/01-welcome". */
  slug: string;
  entry: CollectionEntry<'lessons'>;
  /** Language of the content actually shown. */
  contentLang: Lang;
  /** True when the lesson is missing in the requested language and the default one is shown. */
  isFallback: boolean;
}

/** All lessons for `lang`, sorted by level and order. Untranslated lessons fall back to English. */
export async function getLessons(lang: Lang): Promise<Lesson[]> {
  const entries = await getCollection('lessons', (entry) => !entry.data.draft);

  const bySlug = new Map<string, Partial<Record<Lang, CollectionEntry<'lessons'>>>>();
  for (const entry of entries) {
    const [entryLang, ...rest] = entry.id.split('/');
    if (!isLang(entryLang)) continue;
    const slug = rest.join('/');
    bySlug.set(slug, { ...bySlug.get(slug), [entryLang]: entry });
  }

  const lessons: Lesson[] = [];
  for (const [slug, versions] of bySlug) {
    const contentLang = versions[lang] ? lang : defaultLang;
    const entry = versions[contentLang];
    if (!entry) continue;
    lessons.push({ slug, entry, contentLang, isFallback: contentLang !== lang });
  }

  return lessons.sort(
    (a, b) => a.entry.data.level - b.entry.data.level || a.entry.data.order - b.entry.data.order,
  );
}
