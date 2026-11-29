// Astro integration: when the site is built for a sub-folder (GitHub Pages: /learn-piano/), put the base path in front of
// the root-relative lesson links written in Markdown/MDX ("/en/lessons/…", "/ru/…"). Components already build their
// links with localizePath() from src/i18n/utils.ts; this covers the links typed into lesson text.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @param {{ base: string }} options @returns {import('astro').AstroIntegration} */
export default function baseLinks({ base }) {
  const prefix = base.replace(/\/+$/, '');
  return {
    name: 'base-links',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        if (!prefix) return;
        const root = fileURLToPath(dir);
        let changed = 0;
        /** @param {string} folder */
        const walk = (folder) => {
          for (const entry of readdirSync(folder, { withFileTypes: true })) {
            const path = join(folder, entry.name);
            if (entry.isDirectory()) walk(path);
            else if (entry.name.endsWith('.html')) {
              const html = readFileSync(path, 'utf8');
              const fixed = html.replace(/(href|src)="\/(en|ru)\//g, `$1="${prefix}/$2/`);
              if (fixed !== html) {
                writeFileSync(path, fixed);
                changed++;
              }
            }
          }
        };
        walk(root);
        logger.info(`added ${prefix} to lesson links in ${changed} pages`);
      },
    },
  };
}
