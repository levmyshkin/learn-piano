---
name: site-check
description: How to verify the learn-piano site after changes — npm run verify (type check, music lint, build, links, lessons, trainers), npm run lint:music, dev-server restarts, browser smoke tests and known environment problems. Use before saying any lesson, trainer or component work is done, or when the dev server/build misbehaves.
---

# Checking the learn-piano site

All commands run in `site/` (the Astro project). Run them yourself — don't ask the user to.

## The two scripts

| Command | What it checks |
|---------|----------------|
| `npm run lint:music` | every `MelodyPlayer`, `Staff`, `RhythmTapTrainer`, `NoteReadingTrainer` in the lessons: note names, lengths the staff can draw, bar lengths vs. time signature (pickups allowed), finger-list counts (rests and tied notes skipped), chord symbols, `accompany` with Roman numerals, right/left hand same length, rhythm patterns in full bars, **English vs Russian music identical**. `npm run lint:music -- level-2` limits to matching paths. |
| `npm run verify` | 1 `astro check` · 2 `lint:music` · 3 `astro build` · 4 internal links in all built pages · 5 lessons: untranslated / Russian-only, `order` = file number, `level` = folder, counts per level · 6 trainers: `registry.ts` ↔ `TrainerHost.tsx`. Deletes `dist/` afterwards (`-- --keep` to keep it). Exit code 1 on failure. |

Scripts live in `site/scripts/`. `lint-music.mjs` re-implements the notation parser of
`src/components/piano/melody.ts` — **update both together** when the notation changes, and test the linter on a
deliberately broken temporary lesson (then delete it).

## When to run what

- After editing lesson music → `npm run lint:music`.
- Before telling the user something is finished → `npm run verify` must print **All checks passed**.
- Warnings are allowed only when explained (e.g. a lesson not translated yet on purpose).

## Dev server

- Start: `npx astro dev --background` (http://localhost:4321) · status/logs: `npx astro dev status` / `npx astro dev logs`
  · stop: `npx astro dev stop`.
- After adding a React component, a dependency, or changing `astro.config.mjs`: stop, delete `node_modules/.vite`,
  start again. Symptoms of a stale cache: `_jsxDEV is not a function`, `Failed to fetch dynamically imported module`,
  islands that render but don't react.
- After renaming/moving lesson files, stop the dev server before `astro build` (a running watcher once broke the build).
- Lazy-imported libraries (`tone`, `vexflow/bravura`) must stay in `vite.optimizeDeps.include` in `astro.config.mjs`.

## Browser smoke test (claude-in-chrome)

1. Open the changed pages in a **new tab**; scroll every `figure`/player into view (they are `client:visible`).
   Scroll with real wheel scrolling (computer tool `scroll`) or open `#heading-anchor` URLs — `scrollIntoView()` from JS
   does not trigger hydration in the automation tab, so islands look empty.
2. Screenshot/zoom to check: notation drawn, labels not cut off, no overlapping text, diagrams readable.
3. Trainers: click answers with JS (`document.querySelector('[class*=_trainer_]')`) and read the feedback/score.
   Audio needs one real click (computer tool) to unlock.
4. MIDI without hardware: fake `navigator.requestMIDIAccess` before clicking "Connect"; clear
   `localStorage['learn-piano:midi-enabled']` afterwards. Never approve real permission prompts.
5. Read console errors (`read_console_messages`, pattern `staff|rror`). Close your tab when done.

## Known environment facts

- Node 22.22.0 on Windows; Astro is **pinned** to 7.4.1 with `@astrojs/react` 7.1.0 and `@astrojs/mdx` 8.1.0
  (newer Astro needs Node ≥ 22.23.4; a newer React integration with this Astro broke hydration). Don't upgrade casually.
- Shell is Git Bash: avoid editing code with `node -e`/`sed`/`perl` when it contains `${…}`, backticks or `\b` — they get
  mangled. Use the Edit/Write tools, or write a script file to the scratchpad and run it.
- In MDX, a bare `<` in text breaks the build; front-matter titles containing `:` must be quoted.
