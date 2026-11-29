---
name: russian-translation
description: How to write the Russian version of learn-piano lessons, trainers and UI — music terminology glossary, note and octave naming, style, where translations live, and fallbacks. Use whenever writing or editing Russian text (lessons in site/src/content/lessons/ru, i18n strings, trainer messages).
---

# Russian translation for the learn-piano site

English is the source language; every lesson, trainer and UI string also exists in **Russian**. The Russian version
must teach the same thing with the **same music** — only words change.

## Where translations live

| What | Where |
|------|-------|
| Lessons | `site/src/content/lessons/ru/…` — same path as the English file |
| Site UI (menus, level names, lesson pager) | `site/src/i18n/ui.ts` (`ru: typeof en`) |
| Shared piano UI (MIDI, sound, player, metronome) | `site/src/components/piano/i18n.ts` |
| Each trainer | `messages = { en, ru }` at the top of the trainer (or its `i18n.ts`) |
| Trainer titles / variants | `site/src/components/trainers/registry.ts` |
| Diagram labels | dictionaries inside `components/diagrams/*.astro` and `piano/Hands.tsx` |
| Note names | `NATURAL_NAMES` in `components/piano/notes.ts` (До Ре Ми…), chord names in `chords.ts` |

A missing Russian lesson falls back to English with a notice; `npm run verify` lists untranslated lessons.
`npm run lint:music` warns when the Russian lesson's music differs from the English one.

## Rules

- Keep **all components, props and notation identical** to the English lesson; change only text, `lang="ru"`,
  `title`, `caption`, `label`s and marker texts.
- Address the reader as **«вы»** (lessons) — trainers' short commands may use the imperative («Нажми…» in Level 0
  trainers is the existing style; new trainers use «вы»: «Нажмите…»).
- Don't translate song titles that are known internationally in English (*Jingle Bells*, *Amazing Grace*,
  *Mary Had a Little Lamb*); add a Russian gloss in brackets when helpful: «Lightly Row» («Лодочка»).
- Note names in text: **До Ре Ми Фа Соль Ля Си**, accidentals with symbols: **Фа♯, Си♭**; spoken: «фа-диез», «си-бемоль».
  Letter names (C D E…) are explained once and used for **chord symbols** (C, Am, G7 stay Latin).
- Octaves: the site numbers octaves scientifically (**До4 = C4 = Middle C**). In text, give the traditional name
  once where it helps: «До первой октавы (C4)», «До малой октавы (C3)», «До большой октавы (C2)», «До второй октавы (C5)».
- Counting: «раз – два – три – четыре», eighths «раз-и два-и» (notation still shows "1 & 2 &").
- Tempo: «уд/мин» (BPM). Italian terms stay Italian (Andante, *rit.*, *a tempo*); dynamics with Russian readings
  (пиано, форте, меццо-форте).
- In MDX, Russian headings get Cyrillic anchors (`## Драйверы` → `#драйверы`); links to them must use the Cyrillic id.

## Glossary

| English | Russian |
|---------|---------|
| staff / grand staff | нотный стан / фортепианная нотная строка (две строки) |
| treble clef / bass clef | скрипичный ключ / басовый ключ |
| ledger line | добавочная линейка |
| line / space | линейка / промежуток |
| bar (measure) / bar line | такт / тактовая черта |
| time signature | размер |
| key signature | знаки при ключе (ключевые знаки) |
| upbeat, pickup | затакт |
| beat / tempo | доля / темп |
| whole / half / quarter / eighth note | целая / половинная / четвертная / восьмая |
| dotted half / dotted quarter | половинная с точкой / четверть с точкой |
| rest | пауза |
| beam / flag | вязка / флажок |
| tie / slur | связка (связочная лига) / лига |
| legato / staccato | легато / стаккато |
| accidental: sharp / flat / natural | знак альтерации: диез / бемоль / бекар |
| half step / whole step | полутон / тон (Т, П in patterns) |
| step / skip (2nd / 3rd) | шаг (секунда) / через одну (терция) |
| unison, 4th, 5th, 6th, 7th, octave | прима, кварта, квинта, секста, септима, октава |
| major / minor (scale, chord) | мажор / минор |
| major 3rd / minor 3rd | большая терция / малая терция |
| natural / harmonic minor | натуральный / гармонический минор |
| relative minor | параллельный минор |
| tonic / subdominant / dominant | тоника / субдоминанта / доминанта |
| triad / seventh chord / V7 | трезвучие / септаккорд / доминантсептаккорд |
| root / 3rd / 5th (of a chord) | основной тон / терция / квинта |
| root position / 1st / 2nd inversion | основной вид / секстаккорд / квартсекстаккорд |
| cadence | каденция |
| chord symbols, lead sheet | буквенные обозначения аккордов, лид-шит |
| accompaniment pattern / Alberti bass / oom-pah | фактура аккомпанемента / альбертиевы басы / «бас-аккорд» |
| hand position / C position / Middle C position | позиция руки / позиция До / позиция «До в центре» |
| thumb under / finger over | подкладывание большого пальца / перекладывание пальца |
| shift / extension / hand crossing | смена позиции / растяжка / перекрещивание рук |
| fingering / finger numbers | аппликатура / номера пальцев |
| sustain pedal / direct / legato pedal | правая педаль / прямая / запаздывающая педаль |
| phrase / phrasing | фраза / фразировка |
| dynamics / crescendo / diminuendo | динамика / крещендо / диминуэндо |
| sight-reading | чтение с листа |
| ear training | развитие слуха |
| checkpoint | контрольная точка |
| trainer | тренажёр |
