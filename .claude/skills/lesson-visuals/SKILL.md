---
name: lesson-visuals
description: How to add pictures to the learn-piano lessons — keyboard diagrams, hands/posture/pedal diagrams, sheet music (VexFlow Staff) and playable examples (MelodyPlayer). Use when writing or editing a lesson in site/src/content/lessons, or when a lesson needs "images", notation, finger numbers, chord symbols or a "Play it" player.
---

# Lesson visuals for the learn-piano site

All pictures are **components inside MDX lessons**, not image files. They are drawn in code (SVG), so they
translate with the lesson, follow dark mode and scale on phones. Lessons live in
`site/src/content/lessons/<en|ru>/level-<n>/<NN>-<slug>.mdx`, always in **English and Russian** with the same path.

## Pick the right component

| Need | Component | Static or interactive |
|------|-----------|-----------------------|
| Keys on a keyboard: highlights, note names, finger numbers, arrows, brackets | `components/diagrams/KeyboardDiagram.astro` | static (no `client:`) |
| Both hands with finger numbers 1–5 | `components/piano/Hands.tsx` | static if used without `client:` |
| Sitting position (side view) | `components/diagrams/PostureDiagram.astro` | static |
| Curved vs flat fingers | `components/diagrams/HandShapeDiagram.astro` | static |
| Pedal timing (direct vs legato) | `components/diagrams/PedalDiagram.astro` | static |
| Pedal depth (up / half / down) | `components/diagrams/PedalDepthDiagram.astro` | static |
| Sonata form plan | `components/diagrams/SonataFormDiagram.astro` | static |
| Circle of fifths (keys, signatures, relative minors) | `components/diagrams/CircleOfFifths.astro` (`highlight={['C','G']}`, `majorOnly`) | static |
| Sheet music (notes on a staff) | `components/notation/Staff.tsx` | **needs `client:visible`** (VexFlow draws in the browser) |
| Notation that plays, with highlights and a keyboard | `components/piano/MelodyPlayer.tsx` | `client:visible` |
| Metronome | `components/piano/Metronome.tsx` | `client:visible` |

Import paths always use the `@/` alias, e.g. `import Staff from '@/components/notation/Staff';`.
Every component takes `lang="en"` / `lang="ru"` — it must match the lesson's language.

## KeyboardDiagram

```mdx
<KeyboardDiagram
  lang="en" from="C3" to="B4" labels="white"
  highlight={[{ notes: ['C4'], color: 'yellow' }, { notes: ['F#', 'G#'], color: 'blue' }]}
  fingers={[{ note: 'C4', finger: 1 }, { note: 'E4', finger: 3 }]}
  arcs={[{ from: 'E4', to: 'F4', label: '½' }]}
  brackets={[{ from: 'C3', to: 'B3', label: '1 octave' }]}
  markers={[{ note: 'C4', label: 'Middle C' }]}
  caption="Text under the picture."
/>
```

- `from` / `to` must be **white keys** (use `A2` rather than `B2` when you need B2 visible).
- `highlight`: a note **with** octave (`C4`) = one key; **without** octave (`C`, `F#`) = every such key. First matching rule wins,
  so put specific rules before general ones. Colours: `blue`, `yellow`, `green`, `red`.
- `labels`: `none` | `white` | `all` (black keys show sharp above flat).
- `arcs` = curved arrows above (steps, thumb under, W/H patterns); `brackets` = spans; `markers` = arrows + text below.
  Don't combine many arcs with long labels on narrow keyboards — labels overlap (use short labels like `½`, `W`, `♯`).
- Two hands in one picture: highlight left hand `blue`, right hand `green`, and add `markers` "Left hand" / "Right hand".

## Notation syntax (Staff and MelodyPlayer)

Defined in `components/piano/melody.ts`. One string, tokens separated by spaces:

| Token | Meaning |
|-------|---------|
| `C4`, `F#3`, `Bb2`, `Fn4` | note (scientific pitch, C4 = Middle C); `n` = printed natural sign |
| `:2`, `:0.5`, `:1.5`, `:3` | length in beats (default 1). Supported: 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25, and triplets `:1/3`, `:2/3` (three in a row get a "3") |
| `C4+E4+G4` | chord |
| `r`, `r:2` | rest |
| <code>&#124;</code>, <code>&#124;:</code>, <code>:&#124;</code> | bar line, repeat start, repeat end (the player repeats) |
| `!p` `!mf` `!f` … | dynamic from the next note (printed and played softer/louder) |
| `(C4 … E4)` | slur (played legato) |
| `C4'` | staccato |
| `C4:2~ C4` | tie (held, not replayed; the tied note reuses the finger) |
| `[C]` `[Am]` `[G7]` `[Cm7b5]` `[Bdim7]` `[F/A]` | chord symbol above the next note (Roman numerals like `[ii7]` print only) |
| `Ped` … `*` | sustain pedal down/change … release |
| `{treble}` `{bass}` | clef change from the next note (small clef); `lhClef="treble"` = left-hand staff in treble |
| `voice2="…"` (prop) | second voice on the upper staff, stems down — each voice fills its own bars |
| `{tr}D5` `{mordent}G4` `{prall}B4` `{turn}D5` | ornament sign (played with the key's notes; set `keySig`) |
| `{grace:F#4}G4` `{appo:C5}B4:2` | acciaccatura (slashed, crushed) / appoggiatura (on the beat, half the value) |
| `{rit}` … `{atempo}`, `{fermata}A4:2` | gradual slowing (printed under the staff), fermata (held ~2×) |

**Fingers:** `fingers="3 3 4 5 …"` = one entry per note or chord (`1+3+5`), **rests and tied notes are skipped**.
Always count notes vs. finger entries before saving — a mismatch shifts every number after it.

**Bars must add up** to the time signature (4/4 → 4 beats). A pickup is a short first bar; the last bar is then shortened.
Check every bar's sum; forgotten `|` between phrases makes bars run together.

## Staff

```mdx
<Staff client:visible lang="en" clef="treble" time="4/4" keySig="G" labels notes="G4 A4 B4 C5 | D5:4" caption="…" />
<Staff client:visible lang="en" time="4/4" notes="E4 D4 C4:2" lh="C3:4" />   {/* two hands → grand staff */}
```

- `clef`: `treble` | `bass` | `grand` (one melody split at Middle C) | `percussion` (one-line rhythm).
- `time` adds the time signature and bar lines and wraps every `barsPerLine` (default 4) bars; a pickup stays on line 1.
- `labels` = note names under notes; `counts` = "1 & 2 &" under notes (use for rhythm lessons): "1 e & a" for sixteenths,
  "trip let" for triplets, every eighth numbered in x/8 (6/8: 1–6).
- `keySig`: any major key, C♯ … C♭ (minor keys: use the relative major) — notes in the key lose their own accidental
  automatically. **A note against the key signature needs `n`** (D natural in E major = `Dn4`); the Staff does not carry
  accidentals through a bar, so write a natural after a sharp/flat of the same letter in the same bar (`A#4 … An4`).
- A rest that fills a whole bar is drawn as a whole rest in any time signature.
- Swing: `MelodyPlayer swing` plays written eighths long–short; to *show* swing, write tied triplets
  (`C5:1/3~ C5:1/3 C5:1/3`).
- The tempo of `MelodyPlayer` always counts quarter notes (in 6/8, say so in the text); `RhythmTapTrainer` and the
  metronome count eighths in x/8.
- Keep pieces to multiples of `barsPerLine` (4) bars where possible — a single leftover bar is stretched over a whole line.
- Without `time`, notes are drawn freely (good for single chords/intervals).

## MelodyPlayer

```mdx
<MelodyPlayer
  client:visible lang="en" clef="treble" time="4/4" tempo={80} labels title="Ode to Joy"
  notes="E4 E4 F4 G4 | …" fingers="3 3 4 5 …"
  lh="C3:4 | G3:4 | …" lhFingers="5 1 …"
/>
```

- Shows the chips (fingers + names), optional sheet music (`clef` or `lh`), and a keyboard; Play/Stop, tempo, repeat.
- `accompany` plays left-hand chords from `[C]`-style symbols (lead sheets). `keySig`, `counts`, `labels` go to the Staff.
- Keep the right hand in a real position: check that the fingering is playable (no thumb on black keys in five-finger
  positions, no impossible jumps). Prefer traditional / public-domain melodies; never include lyrics.

## Writing a lesson with visuals — checklist

1. Explain in 1–3 short sentences, **then** show a picture right after the idea it illustrates.
2. Every new concept gets at least one picture; every playing exercise gets a `MelodyPlayer` ("Play it").
3. MDX gotchas: a bare `<` or `>` in text breaks the build — write `` `<` `` in code. Titles with `:` need quotes in front matter.
4. Write the Russian version with the same components and notation; only text and labels change (`lang="ru"`).
5. In `site/`: `npm run lint:music` (bar lengths, finger counts, notes, en/ru parity), then `npm run verify`
   (type check, build, links — see the `site-check` skill).
6. Look at the page in the browser (dev server on http://localhost:4321): diagrams overlapping, labels cut off at the
   edges, lines of music too crowded, wrong finger chips. Fix and re-check.
7. After adding new React components or deps, restart the dev server with a clean `node_modules/.vite`.

## Editing tips

- Prefer the Edit/Write tools for code with template strings (`${…}`, backticks) — shell one-liners mangle them (perl `s///` replacements interpolate `${…}` and `$1`; `|` delimiters clash with `|` in patterns).
- When changing Staff/KeyboardDiagram, re-check several existing lessons (Level 0 geography, Level 1 lessons 2, 8, 12,
  Level 2 lessons 5, 7, 14, 17) because every lesson uses them.
