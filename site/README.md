# Learn Piano — site

The web version of the piano course from [`../COURSE.md`](../COURSE.md).
It's built with [Astro](https://docs.astro.build): lessons are Markdown/MDX files, and trainers are React components.
Languages: **English** (default) and **Russian**.

## Commands

| Command | Action |
|---------|--------|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server at http://localhost:4321 |
| `npm run build` | Build the static site to `dist/` |
| `npm run preview` | Preview the build |
| `npm run check` | Type-check `.astro`, `.ts` and `.tsx` files |
| `npm run lint:music` | Check the music in lessons: bar lengths, finger counts, notes, chord symbols, en/ru parity |
| `npm run verify` | Everything: type check, music, build, internal links, lessons, trainers |

> Versions are pinned (`astro@7.4.1`, `@astrojs/react@7.1.0`, `@astrojs/mdx@8.1.0`) because newer
> Astro releases need Node ≥ 22.23.4. After upgrading Node, run `npx @astrojs/upgrade`.

## Structure

```
src/
├── content/lessons/<lang>/level-<n>/<NN>-<name>.md(x)   ← lesson pages
├── content.config.ts          ← lesson front-matter schema
├── components/
│   ├── diagrams/              ← static pictures for lessons: KeyboardDiagram, CircleOfFifths, PostureDiagram, HandShapeDiagram, PedalDiagram, PedalDepthDiagram, SonataFormDiagram
│   ├── piano/                 ← shared parts: Keyboard, Hands, note helpers, MIDI input (midi.ts), sound (sound.ts)
│   └── trainers/
│       ├── registry.ts        ← trainer list: titles, descriptions, variants
│       ├── TrainerHost.tsx    ← renders a trainer by id (used by the trainer pages)
│       ├── common.tsx         ← score, header, shared strings
│       ├── Trainer.module.css ← shared trainer styles
│       └── <trainer-id>/      ← component (+ its own strings)
├── i18n/
│   ├── config.ts              ← languages, default language, pick()
│   ├── ui.ts                  ← site interface strings
│   └── utils.ts               ← localized URLs, language switcher
├── layouts/BaseLayout.astro
├── lib/lessons.ts             ← loads lessons per language, with English fallback
└── pages/
    └── [...lang]/             ← every page exists once per language (empty lang = English)
        ├── index.astro, privacy.astro
        ├── lessons/index.astro, [...slug].astro
        └── trainers/index.astro, [id].astro
```

URLs: English has no language prefix, other languages do — `/lessons/level-0/05-keyboard-geography/` and
`/ru/lessons/level-0/05-keyboard-geography/`. Pages get the language with `langFromParams(Astro.params)` and list
their routes with `langStaticPaths()` / `langParam(lang)`; links are built with `localizePath(lang, 'lessons/…')`.

## Design

The site looks like the front page https://levmyshkin.github.io/ : drifting coloured lights behind the page
(`.aurora` in `BaseLayout.astro`), glass panels, violet → pink gradients and the Outfit font (Google Fonts). It follows
the system's dark or light mode.

- All colours are tokens in `src/styles/global.css`: `--bg`, `--surface` (solid panels, SVG fills), `--glass`
  (see-through cards), `--text`, `--muted`, `--border`, `--accent` (links), `--from` / `--to` (the gradient),
  `--correct`, `--wrong`, `--radius`, `--radius-lg`, `--shadow`. Components and diagrams use only these tokens, so new
  ones should too — then they work in both modes.
- Shared classes: `.card` (glass panel), `.notice` (panel with a gradient edge), `.button` and `.button.secondary`,
  `.gradient-text`, `.muted`.
- The logo is `src/components/Logo.astro`; `public/favicon.svg` is the same drawing.
- The footer links come from `footer` in `src/i18n/ui.ts`.

## Adding a lesson

1. Create `src/content/lessons/en/level-1/01-reading-the-staff.md` with this front matter:
   ```yaml
   ---
   title: Reading the staff
   description: Lines, spaces and clefs.
   level: 1        # 0–4, matching COURSE.md
   order: 1        # position inside the level
   ---
   ```
2. Translate it by creating the **same path** under `ru/`.
   Until it exists, the Russian site shows the English version with a "not translated yet" notice.

Use `.mdx` when the lesson embeds a trainer:

```mdx
import KeyboardGeographyTrainer from '@/components/trainers/keyboard-geography/KeyboardGeographyTrainer';

<KeyboardGeographyTrainer client:visible lang="en" />
```

### Keyboard pictures in lessons

`components/diagrams/KeyboardDiagram.astro` draws a static keyboard (SVG, no JavaScript), with note names in the lesson's language:

```mdx
import KeyboardDiagram from '@/components/diagrams/KeyboardDiagram.astro';

<KeyboardDiagram
  lang="en" from="C3" to="B4" labels="white"
  highlight={[{ notes: ['C4'], color: 'blue' }, { notes: ['C'], color: 'yellow' }]}
  brackets={[{ from: 'C3', to: 'B3', label: '1 octave' }]}
  markers={[{ note: 'C4', label: 'Middle C' }]}
  caption="Text under the picture"
/>
```

- `labels`: `none`, `white` or `all`.
- `highlight`: a note with an octave (`C4`) highlights one key, and a note without one (`C`, `F#`) highlights every key with that name.
  The first matching rule wins. Colors: `blue`, `yellow`, `green`, `red`.
- `brackets` are drawn above the keys, `markers` (arrows) below.

`components/diagrams/CircleOfFifths.astro` draws the circle of fifths: major keys outside, relative minors inside,
signatures around the edge — `<CircleOfFifths lang="en" highlight={['C', 'G', 'F']} caption="…" />`.
Note names that keep their spelling (C♭, E♯) come from `spelledNoteName()` in `components/piano/notes.ts`.

## Adding a trainer

1. Create `src/components/trainers/<id>/`:
   - `i18n.ts`: `const en = {...}; const ru: typeof en = {...}; export const messages = { en, ru };`
     TypeScript reports any key missing from a translation. Use functions for text that has values,
     e.g. ``score: (n: number) => `Score: ${n}` ``.
   - `<Name>Trainer.tsx`: takes a `lang` prop and reads strings with `const t = pick(messages, lang)`.
   - Note names: use `noteName()` / `pitchClassName()` from `components/piano/notes.ts`. They return
     `C D E…` in English and `До Ре Ми…` in Russian.
   - Avoid randomness during the first render. Choose random values in `useEffect`, so the server and client render the same output.
   - MIDI keyboard support (see `components/piano/midi.ts`):
     ```tsx
     const midi = useMidiInput(({ note, velocity }) => handleKey(note));
     // root element: <div onPointerDown={midi.claim}>  — clicking a trainer makes it receive MIDI
     // midi.held — keys held down right now (highlight them as 'active')
     // at the bottom: <MidiStatus lang={lang} midi={midi} />
     ```
     Only one trainer on a page gets the notes: the one clicked last while it is on screen, otherwise the most visible one.
     Notes on channel 10 (drum pads) and controller ports named MCU/HUI/DAW/THRU/ALV are ignored.
2. Add it to `components/trainers/registry.ts` (title, description, variants) and to `COMPONENTS` in `TrainerHost.tsx`.
   The page `/trainers/<id>/` (and `/ru/trainers/<id>/`) is created automatically.

## Sound

`components/piano/sound.ts` plays a sampled grand piano (Salamander samples loaded from tonejs.github.io via Tone.js).
MIDI notes (with velocity and the sustain pedal) and clicks on the on-screen `Keyboard` play automatically.
Browsers allow audio only after a user gesture, so sound unlocks on the first click or key press on the page.
While the samples load, a simple synth plays instead. `MidiStatus` shows the sound on/off button.

### Sheet music

`components/notation/Staff.tsx` draws music with [VexFlow](https://www.vexflow.com/) in the browser, using the same
notation as the melody player:

```mdx
import Staff from '@/components/notation/Staff';

<Staff client:visible lang="en" clef="treble" time="4/4" labels notes="C4 D4 E4 F4 | G4:4" caption="…" />
```

- `clef`: `treble`, `bass`, `grand` (notes from Middle C up go on the treble staff), or `percussion` (one-line rhythm staff).
- `time` adds a time signature and bar lines (`|`). With it, a new line starts every `barsPerLine` bars (default 4).
- `labels` shows note names under the notes; `highlight` / `states` colour notes (used by players and trainers).
- `MelodyPlayer` shows the same sheet music when given `clef` (and `time`, `labels`).

### Metronome

`components/piano/Metronome.tsx` (`<Metronome client:visible lang="en" bpm={60} beats={4} />`). Timing uses the audio clock
(`startClock` in `sound.ts`), which the rhythm trainer uses too.

### Melody player

`components/piano/MelodyPlayer.tsx` plays written music: it highlights each note in the notation and on a keyboard,
with tempo and repeat controls. The notation format is described in `components/piano/melody.ts`:

```mdx
import MelodyPlayer from '@/components/piano/MelodyPlayer';

<MelodyPlayer
  client:visible lang="en" tempo={90}
  notes="E4 D4 C4:2 | C4:0.5 C4:0.5 D4:0.5 D4:0.5 | C4+E4+G4:2 r:2"
  fingers="3 2 1 1 1 2 2 1+3+5"
/>
```

- A note is `C4`, `F#3` or `Bb2`; `Fn4` shows a natural sign. `:beats` sets the length (default 1, fractions like `:0.5` work).
- `C4+E4+G4` is a chord, `r` is a rest, and `|` is a bar line. `|:` … `:|` are repeat signs (played twice).
- `!pp` `!p` `!mp` `!mf` `!f` `!ff` set the dynamic from the next note on (printed, and played louder or softer).
- `(` before a note starts a slur and `)` after a note ends it (played legato); `'` after a note makes it staccato.
- `fingers` is optional: one entry per note or chord (rests are skipped).
- Two hands: add `lh="…"` (and `lhFingers`) — the music becomes a grand staff and both hands play together.
  `Staff` takes the same `lh` prop.
- `~` after a note ties it to the next one (held, not replayed; a tied note keeps its finger).
- `[C]`, `[Am]`, `[G7]`, `[F/A]` before a note print a chord symbol above it. With `accompany`, `MelodyPlayer` plays
  left-hand block chords from the symbols (chord helpers are in `components/piano/chords.ts`).
- `Ped` before a note presses (or changes) the sustain pedal; `*` releases it. The player lets notes ring accordingly.
- `keySig="G"` adds a key signature (any key, C♯ to C♭; notes in the key lose their own sharp/flat); `counts` prints
  "1 & 2 &" under the notes ("1 e & a" for sixteenths, "trip let" for triplets; in x/8 time every eighth is counted).
- Lengths that can be drawn: 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25, and triplets `:1/3` (eighth) and `:2/3` (quarter) —
  three of them in a row get a "3". `time="6/8"` and `"3/8"` beam eighths in threes. A rest filling a whole bar is
  drawn as a whole rest in any time signature.
- `{treble}` / `{bass}` before a note changes the clef from there (a small clef is drawn). `lhClef="treble"` puts the
  left hand in the treble clef; `clef="bass"` with `lh` puts the right hand in the bass clef.
- `voice2="…"` adds a second voice on the upper staff (stems down, main voice stems up), played together with `notes`;
  each voice must fill its bars. The linter checks it like `lh`.
- Chord symbols: `C Cm Cdim Caug Csus2 Csus4 C7 Cmaj7 Cm7 Cm7b5 Cdim7`, slash chords `C/E`; printed with ♭/♯.
  Roman numerals (`[ii7]`, `[V7]`, `[viiø7]`, `[IVmaj7]`) can be printed but not played with `accompany`.
- Without `barsPerLine`, lines hold 4 bars — 2 or 1 when bars are full of short notes.
- `swing` (MelodyPlayer) plays pairs of eighths long–short (2/3 + 1/3 of the beat); write swing rhythms for
  `RhythmTapTrainer` as tied triplets (`C4:1/3~ C4:1/3 C4:1/3`) — tied notes aren't tapped.
- Ornaments (may be attached to the note): `{tr}D5:2` trill, `{mordent}G4` (lower, with stroke), `{prall}B4` (upper
  mordent), `{turn}D5`; grace notes `{grace:F#4}G4` (acciaccatura, slashed) and `{appo:C5}B4:2` (appoggiatura).
  The player sounds them with the notes of `keySig` (`components/piano/ornaments.ts`).
- Tempo: `{rit}` slows down gradually until `{atempo}` (or the end), `{fermata}A4:2` holds a note about twice as long;
  "rit." / "a tempo" are printed under the staff, the fermata above.

### More trainers

- `ScaleTrainer` (`scale`, `kind`, `hand`, `octaves`, `picker`): play a scale up and down; every note is checked and the
  next finger shown. `kind`: `major` (default), `natural`, `harmonic`, `melodic`, `arpeggio`, `arpeggio-minor`,
  `chromatic`; `octaves`: 1–4 (3–4 are shown on a grand staff); `picker` adds menus to choose all of these. Notes, spelling (E♯, B♭…), standard
  fingerings and key signatures come from `trainers/scale/scales.ts` (`buildScale`, `keysOf`).
- `RhythmDictationTrainer` (`patterns`, `time`, `bpm`, `choices`): hear a rhythm after a count-in bar and pick the matching
  notation (patterns are linted like the rhythm-tap ones).
- `EvennessTrainer` (`bpm`, `perBeat` 1–4, `count`): play steady notes with the metronome; charts the timing of each note
  (early/late in ms) and, with MIDI, its velocity.
- `TransposeTrainer` (`melodies` in C major, `keys`): play a melody in another key; uses `transposeNotation()` from
  `trainers/scale/scales.ts`, which keeps correct spelling (F♯ in G, B♭ in F).
- `SightReadingTrainer` (`keys`, `hand`, `bars`, `stepsOnly`): a new random melody every time (built from
  `buildScale`); play it through without stopping — wrong notes turn red but the melody goes on; the result shows right
  notes and seconds. Toggles hide the on-screen keyboard and accept any octave.
- `KeySignatureTrainer` (`keys`, `minor`, `clefs`): name the major key (or relative minor) from a key signature;
  answers by button or by playing the tonic on MIDI, then shows the rule (last sharp + half step, second-to-last flat).
- `ChordTrainer` (`chords`, `modes`: `build` | `identify` | `inversion`): play, name or invert chords.
- `EarTrainer` also has `chordQuality` (major/minor, or all four types with `triads={['major', 'minor', 'dim', 'aug']}`),
  `cadence` (finished/unfinished) and `bass` (play the bass notes of four chords, any octave) modes, and intervals up to
  `maxInterval={8}`.

### Ear trainer

`components/trainers/ear/EarTrainer.tsx`: modes `highLow`, `interval` (with `maxInterval` 3–5) and `echo`
(with `echoLength`), e.g. `<EarTrainer client:visible lang="en" modes={['echo']} echoLength={4} />`.

## Adding a language

1. Add it to `languages` in `src/i18n/config.ts` (it gets the URL prefix `/<code>/`).
2. Add a dictionary to `src/i18n/ui.ts`, each trainer's `i18n.ts`, `registry.ts`, and
   `NATURAL_NAMES` in `components/piano/notes.ts`. Type-checking (`npm run check`) shows each place still missing it.
3. Translate lessons into `src/content/lessons/<lang>/` (missing ones fall back to English).
