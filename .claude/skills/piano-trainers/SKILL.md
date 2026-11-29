---
name: piano-trainers
description: How to build an interactive trainer (React) for the learn-piano site — structure, translations, on-screen keyboard, MIDI keyboard input, piano sound, scoring, registration on the Trainers page, embedding in lessons and testing. Use when asked to create or change a trainer, game, quiz or practice tool in site/src/components/trainers.
---

# Building trainers for the learn-piano site

A trainer is a React component in `site/src/components/trainers/<id>/`. It runs as an Astro island
(`client:visible`) inside lessons and on its own page `/trainers/<id>/` (`/ru/trainers/<id>/`). Every trainer must work with the
**mouse/touch**, with a **USB MIDI keyboard** (the owner uses an Arturia MiniLab 3), and in **English and Russian**.

## File layout

```
trainers/<id>/<Name>Trainer.tsx   ← the component (strings at the top, or in ./i18n.ts)
trainers/common.tsx               ← useScore, TrainerHeader, useCommon (shared strings), randomOther
trainers/Trainer.module.css       ← shared look: trainer, header, stats, prompt, target, big, answers,
                                    rightAnswer, wrongAnswer, modes, feedback, ok, bad, controls
trainers/registry.ts              ← title/description/level/variants for the Trainers page
trainers/TrainerHost.tsx          ← id → component map (the page renders any trainer by id)
```

Shared piano building blocks in `components/piano/`:

| Module | Use for |
|--------|---------|
| `Keyboard.tsx` | on-screen keys: `from`, `to` (white keys), `lang`, `showLabels`, `octaveMarks`, `keyStates`, `onKeyPress`, `sound` |
| `notes.ts` | `parseNote('C#4')`, `noteName(midi, lang, {octave, accidental})`, `pitchClassName`, `pitchClass`, `isBlack`, `toScientific`, `whiteKeys`, `noteRange`, `spokenAccidentalName` |
| `chords.ts` | `parseChord('G7')`, `voiceChord(symbol, low, inversion)`, `spellChord`, `chordName(symbol, lang)` |
| `melody.ts` | `parseMelody(notation, fingers)` — the notation used by Staff/MelodyPlayer (see the lesson-visuals skill) |
| `midi.ts` | `useMidiInput(onNoteOn)` → `{ status, devices, held, isActive, claim, rootRef }` |
| `MidiStatus.tsx` | connect button, device name, sound on/off — put it at the bottom of any trainer that takes keys |
| `sound.ts` | `playNotes(midis, seconds)`, `unlockSound()`, `startClock(...)`, `scheduleNotes`, `scheduleTick`, `audioNow` |
| `../notation/Staff.tsx` | show the question as sheet music (`notes`, `clef`, `keySig`, `states`, `highlight`) |

## Component skeleton

```tsx
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { type Midi } from '@/components/piano/notes';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: { title: 'My trainer', instruction: '…', wrong: (name: string) => `That was ${name}.` },
  ru: { title: 'Мой тренажёр', instruction: '…', wrong: (name: string) => `Это ${name}.` },
};

export default function MyTrainer({ lang = 'en' }: { lang?: Lang }) {
  const t = pick(messages, lang);
  const c = useCommon(lang);                       // Correct!, Skip, Reset, Next, score text…
  const { score, hit, miss, reset } = useScore();
  const [q, setQ] = useState<Question | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Random questions are made in an effect, never during render (server and client must render the same).
  useEffect(() => { next(); return () => clearTimeout(timer.current); }, []);

  const answer = (midi: Midi) => { /* compare, hit()/miss() once per question, setTimeout(next, 700–1300 ms) */ };
  const midi = useMidiInput(({ note }) => answer(note));

  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((n) => (keyStates[n] = 'active'));   // show keys held on the MIDI keyboard

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      …
      <Keyboard from="C3" to="B4" lang={lang} keyStates={keyStates} onKeyPress={answer} />
      <p className={styles.feedback} aria-live="polite">…</p>
      <div className={styles.controls}>…Skip / Reset…</div>
      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
```

## Rules that matter

- **Translations:** strings in `messages = { en, ru }` with `ru: typeof en` (TypeScript then reports missing keys).
  Use functions for text with values. Note names always via `noteName`/`pitchClassName` (C D E… / До Ре Ми…).
  Spelled names (C♭, E♯ — the letter matters) via `spelledNoteName("Cb", lang)`. Scale data (notes, spelling, standard
  fingerings, key signatures for every major/minor key, arpeggios, chromatic) lives in `trainers/scale/scales.ts` —
  reuse `buildScale` / `keysOf` instead of writing new tables. `transposeNotation(notes, "C", "G")` transposes melody
  notation with correct spelling.
- **MIDI:** `ref={midi.rootRef}` and `onPointerDown={midi.claim}` on the root — only the most visible / last-clicked trainer
  receives notes. If you read `midi.held` directly (chords), also check `midi.isActive`. Drum pads (channel 10) and controller
  ports (MCU/HUI/DAW/THRU/ALV) are already ignored.
- **Sound:** on-screen keys and MIDI keys sound by themselves — don't call `playNotes` again for a key answer
  (double sound). Call `playNotes` only for questions/"Listen" buttons or button answers. Audio unlocks on the first
  click (`unlockSound()` before scheduling). For timing (rhythm, metronome) use `startClock` / `audioNow`, not `setTimeout`.
- **Scoring:** count a question once — the first wrong answer calls `miss()` and sets a `missed` flag; a later correct
  answer then doesn't call `hit()`. Give a helpful hint on mistakes (what was played, what to look for).
- **Accept what makes musical sense:** pitch class when the octave doesn't matter, exact MIDI when it does
  ("right name, wrong octave" message), any inversion for chords.
- **Keyboard ranges** must start and end on white keys; size them to the question (25/37-key controllers: C3–C5 / C3–C6).
- **Layout:** reuse `Trainer.module.css` classes; modes as pill buttons (`styles.modes` + `aria-pressed`).
- **Pickers:** for trainers with many variants, add a `picker` prop with `<select>` menus (see `ScaleTrainer`) instead of
  dozens of registry instances. To test selects from JS, set the value with the native setter and dispatch `change`.

## Register and embed

1. `TrainerHost.tsx`: import the component and add `'<id>': Component` to `COMPONENTS`.
2. `registry.ts`: add `{ id, level, title: {en, ru}, description: {en, ru}, instances: [{ label: {en, ru}, props }] }`.
   The page `/trainers/<id>/` (and `/ru/…`) appears automatically, one section per instance.
3. In lessons: `import X from '@/components/trainers/<id>/<Name>Trainer';` then `<X client:visible lang="en" … />`
   (and the same in the Russian lesson with `lang="ru"`).
4. Document new trainers briefly in `site/README.md`.

## Testing

1. `cd site && npm run verify` — must print "All checks passed" (it also checks that every trainer in `registry.ts`
   is in `TrainerHost.tsx`). See the `site-check` skill.
2. If you added a component or dependency: `npx astro dev stop`, delete `node_modules/.vite`, `npx astro dev --background`
   (stale Vite cache causes "_jsxDEV is not a function" / "Failed to fetch dynamically imported module").
3. In Chrome (claude-in-chrome): open the lesson, click answers via JS (`[class*=_trainer_]` selects CSS-module classes),
   check feedback text and score; use a real click (computer tool) when audio must unlock. Test a wrong answer too.
4. MIDI without hardware: before clicking "Connect", replace `navigator.requestMIDIAccess` with a fake that returns
   `{ inputs: new Map([['1', fakeInput]]) }` and call `fakeInput.onmidimessage({ data: new Uint8Array([0x90, 60, 90]) })`.
   Clear `localStorage['learn-piano:midi-enabled']` afterwards. Never approve real browser permission prompts.
5. Check both the English (`/…`) and Russian (`/ru/…`) pages.
