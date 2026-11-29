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
  build: {
    // Put the CSS (~10 KB, ~3 KB gzipped) inside each page instead of a separate .css file. GitHub Pages serves every
    // file with a 10-minute cache (Cache-Control: max-age=600) and doesn't allow custom headers, so a separate
    // stylesheet is re-downloaded on repeat visits and blocks the first paint ("long cache lifetime" warning).
    inlineStylesheets: 'always',
  },
  // Languages are routed by the site itself, not by Astro's `i18n` option: English (the default, src/i18n/config.ts)
  // at /lessons/…, other languages with a prefix: /ru/lessons/… (src/pages/[...lang]/ and localizePath()).
  vite: {
    // Tone.js is imported lazily (on the first click); pre-bundle it so the dev server serves it right away.
    optimizeDeps: { include: ['tone', 'vexflow/bravura'] },
  },
});
