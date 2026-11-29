// Note helpers shared by all trainers. Notes are MIDI numbers (C4 = middle C = 60).
import type { Lang } from '@/i18n/config';

export type Midi = number;

/** Natural note names per language, starting from C. */
const NATURAL_NAMES: Record<Lang, string[]> = {
  en: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  ru: ['До', 'Ре', 'Ми', 'Фа', 'Соль', 'Ля', 'Си'],
};

/** Pitch classes (0–11) of the white keys, in order C D E F G A B. */
const WHITE_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];

export const pitchClass = (midi: Midi) => ((midi % 12) + 12) % 12;

export const octaveOf = (midi: Midi) => Math.floor(midi / 12) - 1;

export const isBlack = (midi: Midi) => !WHITE_PITCH_CLASSES.includes(pitchClass(midi));

export type Accidental = 'sharp' | 'flat' | 'both';

export interface NoteNameOptions {
  octave?: boolean;
  /** How to name black keys: C♯, D♭ or C♯/D♭. */
  accidental?: Accidental;
}

/** Name of a pitch class (0–11), e.g. 1 → "C♯/D♭" or "До♯/Ре♭". */
export function pitchClassName(pc: number, lang: Lang, accidental: Accidental = 'both'): string {
  const names = NATURAL_NAMES[lang];
  const white = WHITE_PITCH_CLASSES.indexOf(pc);
  if (white !== -1) return names[white];

  const sharp = `${names[WHITE_PITCH_CLASSES.indexOf(pc - 1)]}♯`;
  const flat = `${names[WHITE_PITCH_CLASSES.indexOf(pc + 1)]}♭`;
  if (accidental === 'sharp') return sharp;
  if (accidental === 'flat') return flat;
  return `${sharp}/${flat}`;
}

/** Name of a spelled note without octave, keeping its letter: "F#" → "F♯", "Cb" → "C♭", "E#" → "E♯" (Russian: "Фа♯"…). */
export function spelledNoteName(note: string, lang: Lang): string {
  const letter = note[0].toUpperCase();
  const accidental = note.slice(1).replace(/#/g, '♯').replace(/b/g, '♭');
  return `${pitchClassName(WHITE_PITCH_CLASSES['CDEFGAB'.indexOf(letter)], lang)}${accidental}`;
}

/** How a black key's name is said: "C sharp", "D flat" / "до-диез", "ре-бемоль". */
export function spokenAccidentalName(pc: number, lang: Lang, spelling: 'sharp' | 'flat'): string {
  const names = NATURAL_NAMES[lang];
  const base = names[WHITE_PITCH_CLASSES.indexOf(spelling === 'sharp' ? pc - 1 : pc + 1)];
  if (lang === 'ru') return `${base.toLowerCase()}-${spelling === 'sharp' ? 'диез' : 'бемоль'}`;
  return `${base} ${spelling}`;
}

/** Name of a key, e.g. 60 → "C4" / "До4" (with `octave: true`). */
export function noteName(midi: Midi, lang: Lang, { octave = false, accidental = 'both' }: NoteNameOptions = {}): string {
  const name = pitchClassName(pitchClass(midi), lang, accidental);
  return octave ? `${name}${octaveOf(midi)}` : name;
}

/** Parse scientific pitch notation: "C4" → 60, "F#3" → 54, "Bb2" → 46. */
export function parseNote(note: string): Midi {
  const match = /^([A-Ga-g])([#♯b♭]?)(-?\d)$/.exec(note.trim());
  if (!match) throw new Error(`Invalid note: ${note}`);
  const [, letter, accidental, octave] = match;
  const pc = WHITE_PITCH_CLASSES['CDEFGAB'.indexOf(letter.toUpperCase())];
  const shift = accidental === '#' || accidental === '♯' ? 1 : accidental ? -1 : 0;
  return (Number(octave) + 1) * 12 + pc + shift;
}

/** All MIDI numbers from `from` to `to`, inclusive. */
export function noteRange(from: Midi, to: Midi): Midi[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** Scientific pitch name for the melody notation: 61 → "C#4" (or "Db4" with spelling "flat"). */
export function toScientific(midi: Midi, spelling: 'sharp' | 'flat' = 'sharp'): string {
  const sharp = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const flat = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  return `${(spelling === 'flat' ? flat : sharp)[pitchClass(midi)]}${octaveOf(midi)}`;
}

/** White keys from `from` to `to` (inclusive), as MIDI numbers. */
export function whiteKeys(from: Midi, to: Midi): Midi[] {
  return noteRange(from, to).filter((m) => !isBlack(m));
}
