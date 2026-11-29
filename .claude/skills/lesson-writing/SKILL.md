---
name: lesson-writing
description: How to plan and write lessons for the learn-piano course — research, lesson structure, level-appropriate scope, file naming and numbering, overview tables, COURSE.md, musical correctness and copyright. Use when adding a new level, a batch of lessons, or editing/reordering lessons in site/src/content/lessons.
---

# Writing lessons for the learn-piano course

The course plan is `COURSE.md` (levels 0–4). Each level on the site has an **overview lesson** (`01-overview`) with a topic
table, content lessons, and a **checkpoint** lesson (daily routine + tests) at the end. Every lesson exists in **English
and Russian** (see the `russian-translation` skill). Pictures, notation and players: see the `lesson-visuals` skill.
Interactive tools: see the `piano-trainers` skill.

## Planning a level or batch

1. Read the level in `COURSE.md` and the level's `01-overview` table (if it exists).
2. **Research** with WebSearch: how established methods order the topics (Alfred, Faber, ABRSM, university syllabi,
   reputable teaching sites). Cite sources in the final answer to the user.
3. Write the overview first: a numbered topic table (link = existing lesson, *(coming soon)* = planned), a 30-minute
   practice plan, and the checkpoint list copied from `COURSE.md`.
4. Build missing infrastructure **before** writing lessons (notation features, trainers), then write one lesson,
   check it in the browser, and only then write the rest.
5. When a batch is done: replace "coming soon" rows with links in **both** overviews, and update `COURSE.md` if the
   topics changed.

## Files and numbering

- Path: `site/src/content/lessons/<en|ru>/level-<n>/<NN>-<slug>.mdx` (`.md` if no components).
- Front matter: `title`, `description`, `level` (= folder), `order` (= `NN` in the file name). Quote titles with `:`.
- The URL is `/lessons/level-<n>/<NN>-<slug>/` in English and `/ru/lessons/…` in Russian. Links inside lessons are
  absolute: `/lessons/level-1/02-…/` in English lessons, `/ru/lessons/level-1/02-…/` in Russian ones.
- **Reordering** changes URLs. Rename files in both languages with a script (temp names first so numbers can't collide),
  update `order`, then replace every old path in `src/` and `README.md` — including constants such as
  `MIDI_GUIDE_PATH` (`components/piano/midi.ts`) and `WORKOUT_PATH` (`i18n/utils.ts`). Run `npm run verify` (link check).

## Lesson structure

```
---
title: …
description: one sentence
level: 2
order: 5
---
imports

1–3 sentence intro: what and why.

## Concept           ← short explanation, then a picture right after it
## Hear / see it      ← MelodyPlayer or Staff
## At the piano       ← concrete exercises (numbered steps, tempo, hands separately → together)
## Practise: …        ← a trainer
## Checkpoint         ← 3–4 "- [ ] I can …" items
```

- Short paragraphs, **bold** for key terms on first use, tables for comparisons, numbered steps for procedures.
- Every concept gets a picture; every playing exercise gets a "Play it" player; every lesson ends with a checkpoint.
- Give tempo targets (BPM), and always the method: slowly, hands separately, small sections, count out loud.

## Level-appropriate content

- Use only what earlier lessons taught. Level 1 has no eighth notes or dotted quarters (simplify rhythms and say so);
  key signatures start in Level 2 lesson 7; chord symbols in Level 2 lesson 11.
- Keep melodies inside the hand positions taught so far; extensions/shifts only after Level 2 lesson 13.
- Keyboards: everything up to Level 2 must fit on 25–37 keys (C3–C6) unless the lesson is about the full range.

## Musical correctness

- Run `npm run lint:music` after every change: bar lengths, finger counts, note names, chord symbols, two-hand length,
  and en/ru music parity. Fix every error.
- The linter can't judge musicality — check yourself: fingering is playable (no thumb on black keys in five-finger
  positions, no impossible stretches), chord symbols fit the melody, left-hand ranges sit below the right hand.
- Say the words you use: "Two lines of four bars" must match what the Staff shows; counts of phrases/bars/notes in the
  text must match the notation.
- When unsure of a traditional melody, write it from a well-known simplified version and keep it short; never guess
  a composer or date — omit it if unsure.

## Copyright

- Only **traditional / public-domain** melodies (folk songs, hymns, Baroque/Classical pieces) — arranged simply.
- **Never** include song lyrics. Titles of songs may be mentioned (e.g. to remember an interval).
- Quote other sites only in tiny fragments; summarise in your own words.

## Done means

`npm run verify` passes (see the `site-check` skill), both languages render, and the pages were looked at in the browser.
