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
  // baseLinks: lessons write links as "/lessons/…" or "/ru/lessons/…" — add the base path in front when the site lives in a sub-folder.
  integrations: [react(), mdx(), baseLinks({ base: base === '/' ? '' : base })],
  // Languages are routed by the site itself, not by Astro's `i18n` option: English (the default, src/i18n/config.ts)
  // at /lessons/…, other languages with a prefix: /ru/lessons/… (src/pages/[...lang]/ and localizePath()).
  // Astro's i18n middleware would also blank the redirect pages for the old /en/… addresses (src/pages/en/).
  vite: {
    // Tone.js is imported lazily (on the first click); pre-bundle it so the dev server serves it right away.
    optimizeDeps: { include: ['tone', 'vexflow/bravura'] },
  },
});
