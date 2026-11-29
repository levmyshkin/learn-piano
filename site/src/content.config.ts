import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Lessons live in src/content/lessons/<lang>/level-<n>/<order>-<name>.md(x).
// The same file path in each language folder means "the same lesson".
const lessons = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    level: z.number().int().min(0).max(4),
    order: z.number().int(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { lessons };
