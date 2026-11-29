// Chord symbols: "C", "Am", "G7", "Bb", "F#m", "Cmaj7", "Bdim", "Bm7b5", "Bdim7", "C6", "Cadd9", "Dm9", "G13", "G7sus4", "F/A" (slash = bass note).
import { pick, type Lang } from '@/i18n/config';
import { pitchClass, pitchClassName, type Midi } from './notes';

const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  // Sixths, added ninths, extended and suspended sevenths. Intervals above 12 (9th = 14, 11th = 17, 13th = 21) keep
  // the order in which voiceChord stacks them; 11ths leave out the 3rd and 13ths the 5th, as pianists usually do.
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  add9: [0, 4, 7, 14],
  maj9: [0, 4, 7, 11, 14],
  '9': [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
  '11': [0, 7, 10, 14, 17],
  m11: [0, 3, 7, 10, 14, 17],
  '13': [0, 4, 10, 14, 21],
  '7sus4': [0, 5, 7, 10],
};

/** Regex alternatives for the qualities, longest first so "maj9" isn't read as "maj7"… or "m". */
const QUALITY_PATTERN = 'maj9|maj7|m7b5|m11|m9|m7|m6|dim7|dim|aug|sus2|sus4|7sus4|add9|13|11|9|7|6|m';

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface Chord {
  symbol: string;
  root: number; // pitch class 0–11
  quality: string;
  /** Pitch classes, root first. */
  pcs: number[];
  /** Bass pitch class of a slash chord. */
  bass?: number;
  spelling: 'sharp' | 'flat';
}

function pcOf(letter: string, accidental: string) {
  const shift = accidental === '#' || accidental === '♯' ? 1 : accidental === 'b' || accidental === '♭' ? -1 : 0;
  return (LETTERS[letter] + shift + 12) % 12;
}

export function parseChord(symbol: string): Chord {
  const m = new RegExp(`^([A-G])([#b♯♭]?)(${QUALITY_PATTERN})?(?:/([A-G])([#b♯♭]?))?$`).exec(symbol.trim());
  if (!m) throw new Error(`Unknown chord symbol: ${symbol}`);
  const [, letter, accidental, quality = '', bassLetter, bassAccidental] = m;
  const root = pcOf(letter, accidental);
  return {
    symbol,
    root,
    quality,
    pcs: QUALITIES[quality].map((i) => (root + i) % 12),
    bass: bassLetter ? pcOf(bassLetter, bassAccidental) : undefined,
    spelling: accidental === 'b' || accidental === '♭' ? 'flat' : 'sharp',
  };
}

/**
 * Close-position notes for a chord, with the lowest note at or above `low` (default G2).
 * `inversion` 0 = root position, 1 = 3rd in the bass, 2 = 5th in the bass. A slash chord puts its bass note below.
 */
export function voiceChord(symbol: string, low: Midi = 43, inversion = 0): Midi[] {
  const chord = parseChord(symbol);
  const order = [...chord.pcs.slice(inversion), ...chord.pcs.slice(0, inversion)];
  let note = low + ((order[0] - pitchClass(low) + 12) % 12);
  const notes = [note];
  for (const pc of order.slice(1)) {
    note = note + ((pc - pitchClass(note) + 12) % 12 || 12);
    notes.push(note);
  }
  if (chord.bass !== undefined && chord.bass !== order[0]) {
    const bass = notes[0] - ((pitchClass(notes[0]) - chord.bass + 12) % 12 || 12);
    return [bass, ...notes];
  }
  return notes;
}

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTER_ORDER = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
/** Letter steps above the root for each chord tone (3rd = 2 letters up, 5th = 4, 7th = 6; sus chords differ). */
const LETTER_STEPS: Record<string, number[]> = {
  sus2: [0, 1, 4],
  sus4: [0, 3, 4],
  '7sus4': [0, 3, 4, 6],
  '6': [0, 2, 4, 5],
  m6: [0, 2, 4, 5],
  add9: [0, 2, 4, 1],
  maj9: [0, 2, 4, 6, 1],
  '9': [0, 2, 4, 6, 1],
  m9: [0, 2, 4, 6, 1],
  '11': [0, 4, 6, 1, 3],
  m11: [0, 2, 4, 6, 1, 3],
  '13': [0, 2, 6, 1, 5],
};

/**
 * Spell chord notes correctly by stacking letter names (C7 has B♭, not A♯), as melody tokens like "Bb3".
 * Notes that are not chord tones (none in practice) fall back to sharps.
 */
export function spellChord(symbol: string, midis: Midi[]): string[] {
  const chord = parseChord(symbol);
  const rootLetter = /^[A-G]/.exec(symbol)![0];
  const rootIndex = LETTER_ORDER.indexOf(rootLetter);
  const steps = LETTER_STEPS[chord.quality] ?? [0, 2, 4, 6];
  return midis.map((midi) => {
    const pc = pitchClass(midi);
    const tone = chord.pcs.indexOf(pc);
    const octave = Math.floor(midi / 12) - 1;
    if (tone < 0) return `${SHARP_NAMES[pc]}${octave}`;
    const letter = LETTER_ORDER[(rootIndex + steps[tone]) % 7];
    const diff = (pc - LETTERS[letter] + 12) % 12;
    if (diff === 0 || diff === 1 || diff === 11) return `${letter}${diff === 1 ? '#' : diff === 11 ? 'b' : ''}${octave}`;
    // A double sharp/flat (the 7th of Cdim7 is B𝄫) — the notation has none, so write the enharmonic key instead.
    return `${(chord.spelling === 'flat' ? FLAT_NAMES : SHARP_NAMES)[pc]}${octave}`;
  });
}

const QUALITY_NAMES = {
  en: { '': 'major', m: 'minor', dim: 'diminished', aug: 'augmented', sus2: 'sus2', sus4: 'sus4', '7': 'seventh', maj7: 'major seventh', m7: 'minor seventh', m7b5: 'half-diminished seventh', dim7: 'diminished seventh', '6': 'sixth', m6: 'minor sixth', add9: 'add nine', maj9: 'major ninth', '9': 'ninth', m9: 'minor ninth', '11': 'eleventh', m11: 'minor eleventh', '13': 'thirteenth', '7sus4': 'seven sus four' },
  ru: { '': 'мажор', m: 'минор', dim: 'уменьшённое', aug: 'увеличенное', sus2: 'sus2', sus4: 'sus4', '7': 'септаккорд', maj7: 'большой мажорный септаккорд', m7: 'малый минорный септаккорд', m7b5: 'полууменьшённый септаккорд', dim7: 'уменьшённый септаккорд', '6': 'с секстой', m6: 'минор с секстой', add9: 'с добавленной ноной', maj9: 'большой мажорный нонаккорд', '9': 'доминантовый нонаккорд', m9: 'минорный нонаккорд', '11': 'ундецимаккорд', m11: 'минорный ундецимаккорд', '13': 'терцдецимаккорд', '7sus4': 'септаккорд sus4' },
};

/** Spoken name: "C major", "A minor", "G seventh" / "До мажор", "Ля минор", "Соль септаккорд". */
export function chordName(symbol: string, lang: Lang): string {
  const chord = parseChord(symbol);
  const root = pitchClassName(chord.root, lang, chord.spelling);
  const quality = pick(QUALITY_NAMES, lang)[chord.quality as keyof (typeof QUALITY_NAMES)['en']];
  const base = `${root} ${quality}`;
  return chord.bass !== undefined ? `${base} / ${pitchClassName(chord.bass, lang, chord.spelling)}` : base;
}
