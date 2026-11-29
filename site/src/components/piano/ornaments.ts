// How ornaments and grace notes sound: each one is turned into a few short notes, using the notes of the key
// (a trill on E in G major uses F♯, not F).
import { parseNote, type Midi } from './notes';
import type { MelodyEvent } from './melody';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SHARP_ORDER = 'FCGDAEB';
const FLAT_ORDER = 'BEADGCF';
/** Number of sharps (+) or flats (−) in each major key signature. */
const KEY_COUNT: Record<string, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7,
};

/** The next scale note above (step 1) or below (step −1) a written note like "E4", in the given key. */
export function diatonicNeighbor(written: string, step: 1 | -1, keySig = 'C'): Midi {
  const m = /^([A-G])[#bn]?(-?\d)$/.exec(written);
  if (!m) return parseNote(written) + step * 2;
  let index = LETTERS.indexOf(m[1]) + step;
  let octave = Number(m[2]);
  if (index > 6) {
    index = 0;
    octave++;
  } else if (index < 0) {
    index = 6;
    octave--;
  }
  const letter = LETTERS[index];
  const count = KEY_COUNT[keySig] ?? 0;
  const accidental =
    count > 0 && SHARP_ORDER.slice(0, count).includes(letter) ? '#' : count < 0 && FLAT_ORDER.slice(0, -count).includes(letter) ? 'b' : '';
  return parseNote(`${letter}${accidental}${octave}`);
}

/** One sounding note of an ornament: start and length in seconds from the start of the written note. */
export interface OrnamentStep {
  midis: Midi[];
  at: number;
  length: number;
}

/**
 * The notes that actually sound for an event with an ornament or grace note, lasting `seconds` in total.
 * Returns null for an ordinary note.
 */
export function realizeOrnament(event: MelodyEvent, seconds: number, keySig?: string): OrnamentStep[] | null {
  if (!event.midis.length || (!event.ornament && !event.grace)) return null;
  const main = event.midis;
  const top = event.midis.at(-1)!; // ornaments belong to the top note of a chord
  const written = event.written.at(-1) ?? '';
  const others = main.slice(0, -1);
  const upper = diatonicNeighbor(written, 1, keySig);
  const lower = diatonicNeighbor(written, -1, keySig);
  const fast = Math.min(0.09, seconds / 6); // one ornament note
  const steps: OrnamentStep[] = [];

  if (event.grace) {
    if (event.grace.kind === 'appo') {
      // Appoggiatura: on the beat, half the note's length, then the main note.
      steps.push({ midis: [...others, event.grace.midi], at: 0, length: seconds / 2 });
      steps.push({ midis: [top], at: seconds / 2, length: seconds / 2 });
    } else {
      // Acciaccatura: crushed in, as short as possible.
      steps.push({ midis: [event.grace.midi], at: 0, length: 0.06 });
      steps.push({ midis: main, at: 0.05, length: seconds - 0.05 });
    }
    return steps;
  }

  const sequence = (notes: Midi[]) => {
    notes.forEach((midi, i) => steps.push({ midis: i === 0 ? [...others, midi] : [midi], at: i * fast, length: fast }));
    const used = notes.length * fast;
    steps.push({ midis: [top], at: used, length: Math.max(fast, seconds - used) });
  };

  if (event.ornament === 'mordent') sequence([top, lower]);
  else if (event.ornament === 'prall') sequence([top, upper]);
  else if (event.ornament === 'turn') sequence([upper, top, lower]);
  else if (event.ornament === 'tr') {
    // Baroque trill: start on the upper note, alternate for about three quarters of the note, end on the main note.
    // An odd count, so the alternation ends on the upper note and resolves to the (held) main note.
    const count = Math.max(3, Math.floor((seconds * 0.75) / fast / 2) * 2 + 1);
    sequence(Array.from({ length: count }, (_, i) => (i % 2 === 0 ? upper : top)));
  }
  return steps;
}
