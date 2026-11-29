#!/usr/bin/env node
// Full check of the site before calling work done:
//   1. TypeScript / Astro check        4. internal links in the built pages
//   2. music in lessons (lint:music)   5. lessons: translations, numbering, levels
//   3. production build                6. trainers: registry ↔ TrainerHost
//
//   npm run verify            → everything (deletes dist/ afterwards)
//   npm run verify -- --keep  → keep dist/ for inspection
//
// Tip: stop the dev server first (npx astro dev stop) if you just renamed or moved lesson files.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const keep = process.argv.includes('--keep');
const results = [];

function step(name, fn) {
  process.stdout.write(`\n▶ ${name}\n`);
  try {
    const outcome = fn() ?? { ok: true };
    results.push({ name, ...outcome });
  } catch (error) {
    results.push({ name, ok: false, details: [String(error?.message ?? error)] });
  }
  const last = results.at(-1);
  for (const line of last.details ?? []) console.log(`  ${line}`);
  console.log(last.ok ? (last.warn ? '  ⚠ ok with warnings' : '  ✓ ok') : '  ✗ failed');
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: process.platform === 'win32' });
  return { code: result.status ?? 1, out: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

// 1. Type check
step('astro check', () => {
  const { out } = run('npx', ['astro', 'check']);
  const clean = strip(out);
  const errors = Number(/- (\d+) errors?/.exec(clean)?.[1] ?? NaN);
  const warnings = Number(/- (\d+) warnings?/.exec(clean)?.[1] ?? 0);
  const details = clean.split('\n').filter((l) => /error|warning/i.test(l) && !/^- \d/.test(l.trim())).slice(0, 20);
  return { ok: errors === 0, warn: warnings > 0, details: [`${errors} errors, ${warnings} warnings`, ...details] };
});

// 2. Music in lessons
step('lint:music', () => {
  const { code, out } = run('node', ['scripts/lint-music.mjs']);
  const lines = out.trim().split('\n');
  return { ok: code === 0, warn: /[1-9]\d* warnings/.test(out), details: lines.slice(-25) };
});

// 3. Build
step('astro build', () => {
  const { code, out } = run('npx', ['astro', 'build']);
  const clean = strip(out);
  const built = /(\d+) page\(s\) built/.exec(clean)?.[1];
  const errors = clean.split('\n').filter((l) => /\[ERROR\]|Error:/.test(l)).slice(0, 10);
  return { ok: code === 0 && !!built, details: [built ? `${built} pages built` : 'build failed', ...errors] };
});

// 4. Links
step('internal links', () => {
  const dist = join(root, 'dist');
  if (!existsSync(dist)) return { ok: false, details: ['no dist/ — the build failed'] };
  const pages = [];
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) pages.push(p);
    });
  walk(dist);
  const broken = new Set();
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    // Every root-relative link (English pages have no prefix: /lessons/…, Russian: /ru/lessons/…).
    for (const m of html.matchAll(/(?:href|src)="(\/(?!\/)[^"#?]*)/g)) {
      const target = join(dist, decodeURI(m[1]));
      if (!existsSync(join(target, 'index.html')) && !existsSync(target)) broken.add(`${m[1]}  (in ${relative(dist, page)})`);
    }
  }
  return { ok: broken.size === 0, details: [`${pages.length} pages checked`, ...[...broken].slice(0, 30)] };
});

// 5. Lessons
step('lessons', () => {
  const base = join(root, 'src', 'content', 'lessons');
  const list = (lang) => {
    const files = [];
    const walk = (dir) =>
      existsSync(dir) &&
      readdirSync(dir, { withFileTypes: true }).forEach((e) => {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.mdx?$/.test(e.name)) files.push(relative(join(base, lang), p).split(sep).join('/'));
      });
    walk(join(base, lang));
    return files;
  };
  const en = list('en');
  const ru = list('ru');
  const slug = (f) => f.replace(/\.mdx?$/, '');
  const enSlugs = new Set(en.map(slug));
  const ruSlugs = new Set(ru.map(slug));
  const details = [];
  let warn = false;
  let ok = true;

  const missingRu = [...enSlugs].filter((s) => !ruSlugs.has(s));
  const missingEn = [...ruSlugs].filter((s) => !enSlugs.has(s));
  if (missingRu.length) {
    warn = true;
    details.push(`not translated to Russian yet (shown in English): ${missingRu.join(', ')}`);
  }
  if (missingEn.length) {
    warn = true;
    details.push(`Russian-only (hidden on the English site): ${missingEn.join(', ')}`);
  }

  // order in front matter = number in the file name; level in front matter = folder
  for (const [lang, files] of [['en', en], ['ru', ru]]) {
    for (const f of files) {
      const text = readFileSync(join(base, lang, f), 'utf8');
      const order = Number(/^order:\s*(\d+)/m.exec(text)?.[1]);
      const level = Number(/^level:\s*(\d+)/m.exec(text)?.[1]);
      const fileNumber = Number(/(\d+)-[^/]+$/.exec(f)?.[1]);
      const folderLevel = Number(/level-(\d+)\//.exec(f)?.[1]);
      if (order !== fileNumber) {
        ok = false;
        details.push(`${lang}/${f}: order ${order} ≠ file number ${fileNumber}`);
      }
      if (level !== folderLevel) {
        ok = false;
        details.push(`${lang}/${f}: level ${level} ≠ folder level-${folderLevel}`);
      }
    }
  }

  const perLevel = {};
  for (const s of enSlugs) {
    const level = /level-(\d+)/.exec(s)?.[1] ?? '?';
    perLevel[level] = (perLevel[level] ?? 0) + 1;
  }
  details.unshift(
    `en ${en.length} / ru ${ru.length} lessons; per level: ${Object.entries(perLevel)
      .sort()
      .map(([l, n]) => `L${l}=${n}`)
      .join(' ')}`,
  );
  return { ok, warn, details };
});

// 6. Trainers
step('trainers', () => {
  const registry = readFileSync(join(root, 'src/components/trainers/registry.ts'), 'utf8');
  const host = readFileSync(join(root, 'src/components/trainers/TrainerHost.tsx'), 'utf8');
  const ids = [...registry.matchAll(/^\s{4}id: '([^']+)'/gm)].map((m) => m[1]);
  const hostBlock = /COMPONENTS[^{]*\{([\s\S]*?)\};/.exec(host)?.[1] ?? '';
  const hosted = [...hostBlock.matchAll(/^\s*'?([\w-]+)'?\s*:/gm)].map((m) => m[1]);
  const notHosted = ids.filter((id) => !hosted.includes(id));
  const notRegistered = hosted.filter((id) => !ids.includes(id));
  const details = [`${ids.length} trainers in the registry`];
  if (notHosted.length) details.push(`in registry.ts but not in TrainerHost: ${notHosted.join(', ')}`);
  if (notRegistered.length) details.push(`in TrainerHost but not in registry.ts (no page): ${notRegistered.join(', ')}`);
  return { ok: notHosted.length === 0, warn: notRegistered.length > 0, details };
});

if (!keep) rmSync(join(root, 'dist'), { recursive: true, force: true });

console.log('\n──────── summary ────────');
for (const r of results) console.log(`${r.ok ? (r.warn ? '⚠' : '✓') : '✗'} ${r.name}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);
