// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import baseLinks from './plugins/base-links.mjs';

// Where the site is published. Locally both are unset (site at "/"); the GitHub Pages workflow sets them,
// e.g. SITE_URL=https://user.github.io and BASE_PATH=/learn-piano.
const site = process.env.SITE_URL || undefined;
const base = process.env.BASE_PATH || '/';

// https://astro.build/config
export default defineConfig({
  site,
  base,
  // baseLinks: lessons write links as "/en/lessons/…" — add the base path in front when the site lives in a sub-folder.
  integrations: [react(), mdx(), baseLinks({ base: base === '/' ? '' : base })],
  i18n: {
    // English first. Keep in sync with `languages` in src/i18n/config.ts.
    defaultLocale: 'en',
    locales: ['en', 'ru'],
    routing: {
      prefixDefaultLocale: true,
    },
  },
  vite: {
    // Tone.js is imported lazily (on the first click); pre-bundle it so the dev server serves it right away.
    optimizeDeps: { include: ['tone', 'vexflow/bravura'] },
  },
});
