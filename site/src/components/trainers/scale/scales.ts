// Scale data: intervals, standard fingerings, key signatures and correct spelling (E♯ in F♯ major, B♭ in F major…).
import type { Lang } from '@/i18n/config';
import { pick } from '@/i18n/config';
import { parseNote, type Midi } from '@/components/piano/notes';

export type ScaleKind = 'major' | 'natural' | 'harmonic' | 'melodic' | 'arpeggio' | 'arpeggio-minor' | 'chromatic';
export type Hand = 'right' | 'left';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];
const NATURAL = [0, 2, 3, 5, 7, 8, 10, 12];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11, 12];
const MELODIC_UP = [0, 2, 3, 5, 7, 9, 11, 12];

/** One-octave fingering going up, right hand / left hand (the standard ones). */
type Fingering = { rh: number[]; lh: number[] };
const C_LIKE: Fingering = { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [5, 4, 3, 2, 1, 3, 2, 1] };
const BLACK_FLAT: Fingering['lh'] = [3, 2, 1, 4, 3, 2, 1, 3];

const MAJOR_FINGERING: Record<string, Fingering> = {
  C: C_LIKE,
  G: C_LIKE,
  D: C_LIKE,
  A: C_LIKE,
  E: C_LIKE,
  B: { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [4, 3, 2, 1, 4, 3, 2, 1] },
  'F#': { rh: [2, 3, 4, 1, 2, 3, 1, 2], lh: [4, 3, 2, 1, 3, 2, 1, 4] },
  Db: { rh: [2, 3, 1, 2, 3, 4, 1, 2], lh: BLACK_FLAT },
  Ab: { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: BLACK_FLAT },
  Eb: { rh: [3, 1, 2, 3, 4, 1, 2, 3], lh: BLACK_FLAT },
  Bb: { rh: [4, 1, 2, 3, 1, 2, 3, 4], lh: BLACK_FLAT },
  F: { rh: [1, 2, 3, 4, 1, 2, 3, 4], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
};

const MINOR_FINGERING: Record<string, Fingering> = {
  A: C_LIKE,
  E: C_LIKE,
  D: C_LIKE,
  G: C_LIKE,
  C: C_LIKE,
  B: { rh: [1, 2, 3, 1, 2, 3, 4, 5], lh: [4, 3, 2, 1, 4, 3, 2, 1] },
  'F#': { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [4, 3, 2, 1, 3, 2, 1, 4] },
  'C#': { rh: [3, 4, 1, 2, 3, 1, 2, 3], lh: [3, 2, 1, 4, 3, 2, 1, 3] },
  F: { rh: [1, 2, 3, 4, 1, 2, 3, 4], lh: [5, 4, 3, 2, 1, 3, 2, 1] },
};

/** Key signature of each major key, and of each minor key (= its relative major). */
const MINOR_KEY_SIG: Record<string, string> = { A: 'C', E: 'G', B: 'D', 'F#': 'A', 'C#': 'E', D: 'F', G: 'Bb', C: 'Eb', F: 'Ab' };

export const MAJOR_KEYS = Object.keys(MAJOR_FINGERING);
export const MINOR_KEYS = Object.keys(MINOR_FINGERING);

export function isMinor(kind: ScaleKind) {
  return kind === 'natural' || kind === 'harmonic' || kind === 'melodic' || kind === 'arpeggio-minor';
}

/** Keys offered for each kind: arpeggios only where 1-2-3-5 / 5-4-2-1 is the standard fingering;
 *  melodic minor without F♯ and C♯ (their raised 6th and 7th need a different fingering). */
export function keysOf(kind: ScaleKind): string[] {
  if (kind === 'arpeggio') return ['C', 'G', 'F'];
  if (kind === 'arpeggio-minor') return ['A', 'E', 'D'];
  if (kind === 'melodic') return MINOR_KEYS.filter((k) => k !== 'F#' && k !== 'C#');
  if (kind === 'chromatic') return ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  return isMinor(kind) ? MINOR_KEYS : MAJOR_KEYS;
}

export function keySignatureOf(tonic: string, kind: ScaleKind): string | undefined {
  if (kind === 'chromatic') return undefined;
  return isMinor(kind) ? MINOR_KEY_SIG[tonic] : tonic;
}

/** Spell a note as a letter + accidental + octave, given which letter it must use. */
export function spell(midi: Midi, letter: string): string {
  const letterPc = LETTER_PC[letter];
  let diff = (((midi % 12) - letterPc) % 12 + 12) % 12;
  if (diff > 6) diff -= 12; // -1 = flat, +1 = sharp
  const accidental = diff === 1 ? '#' : diff === -1 ? 'b' : diff === 2 ? '##' : diff === -2 ? 'bb' : '';
  const octave = Math.floor((midi - diff) / 12) - 1; // octave of the letter (B#3 = C4)
  return `${letter}${accidental}${octave}`;
}

export interface ScaleSequence {
  /** Notes up and back down. */
  notes: Midi[];
  /** Spelled names for the staff, e.g. "E#5". */
  spelled: string[];
  fingers: number[];
  keySig?: string;
}

export type Octaves = 1 | 2 | 3 | 4;

/** `times` copies of `list`, one after another. */
const repeat = <T,>(list: T[], times: number): T[] => Array.from({ length: times }, () => list).flat();

/** Build the notes, spelling and fingering for a scale up and down. */
export function buildScale(tonic: string, kind: ScaleKind, hand: Hand, octaves: Octaves): ScaleSequence {
  const tonicLetter = tonic[0];
  const tonicPc = parseNote(`${tonic}4`) % 12;
  // Start around the middle of the keyboard and spread outwards: right hand from octave 4 (3 for high tonics in two
  // octaves, 3 for three or four octaves); left hand from octave 3 (2 for two or three octaves, 1 for four).
  const baseOctave =
    hand === 'right'
      ? octaves >= 3 || (octaves === 2 && tonicPc >= 7) ? 3 : 4
      : octaves === 4 ? 1 : octaves >= 2 ? 2 : 3;
  const start = parseNote(`${tonic}${baseOctave}`);

  if (kind === 'chromatic') {
    const up = Array.from({ length: 12 * octaves + 1 }, (_, i) => start + i);
    const fingerOf = (m: Midi, first: boolean) => {
      const pc = m % 12;
      if ([1, 3, 6, 8, 10].includes(pc)) return 3;
      if (hand === 'right') return !first && (pc === 5 || pc === 0) ? 2 : 1; // F and C after E and B
      return pc === 4 || pc === 11 ? 2 : 1; // left hand: E and B with 2
    };
    const upFingers = up.map((m, i) => fingerOf(m, i === 0));
    const sharpsUp = up.map((m) => {
      const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
      return `${names[m % 12]}${Math.floor(m / 12) - 1}`;
    });
    const flatsDown = [...up].reverse().slice(1).map((m) => {
      const names = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
      return `${names[m % 12]}${Math.floor(m / 12) - 1}`;
    });
    return {
      notes: [...up, ...[...up].reverse().slice(1)],
      spelled: [...sharpsUp, ...flatsDown],
      fingers: [...upFingers, ...[...upFingers].reverse().slice(1)],
    };
  }

  if (kind === 'arpeggio' || kind === 'arpeggio-minor') {
    const triad = kind === 'arpeggio' ? [0, 4, 7] : [0, 3, 7];
    const steps = [0, 2, 4];
    const up: Midi[] = [];
    const spelledUp: string[] = [];
    for (let o = 0; o < octaves; o++) {
      triad.forEach((iv, i) => {
        const m = start + 12 * o + iv;
        up.push(m);
        spelledUp.push(spell(m, LETTERS[(LETTERS.indexOf(tonicLetter) + steps[i]) % 7]));
      });
    }
    up.push(start + 12 * octaves);
    spelledUp.push(spell(start + 12 * octaves, tonicLetter));
    // Right hand 1-2-3 in every octave and 5 on top; left hand 5-4-2-1, then 4-2-1 in every further octave.
    const upFingers = hand === 'right' ? [...repeat([1, 2, 3], octaves), 5] : [5, 4, 2, 1, ...repeat([4, 2, 1], octaves - 1)];
    return {
      notes: [...up, ...[...up].reverse().slice(1)],
      spelled: [...spelledUp, ...[...spelledUp].reverse().slice(1)],
      fingers: [...upFingers, ...[...upFingers].reverse().slice(1)],
      keySig: keySignatureOf(tonic, kind),
    };
  }

  // Seven-note scales.
  const intervals = kind === 'major' ? MAJOR : kind === 'natural' ? NATURAL : kind === 'harmonic' ? HARMONIC : MELODIC_UP;
  const downIntervals = kind === 'melodic' ? NATURAL : intervals; // melodic minor comes down natural
  const make = (ivs: number[]) => {
    const notes: Midi[] = [];
    const spelled: string[] = [];
    for (let o = 0; o < octaves; o++) {
      ivs.slice(0, 7).forEach((iv, i) => {
        const m = start + 12 * o + iv;
        notes.push(m);
        spelled.push(spell(m, LETTERS[(LETTERS.indexOf(tonicLetter) + i) % 7]));
      });
    }
    notes.push(start + 12 * octaves);
    spelled.push(spell(start + 12 * octaves, tonicLetter));
    return { notes, spelled };
  };
  const up = make(intervals);
  const down = make(downIntervals);

  const fingering = (isMinor(kind) ? MINOR_FINGERING : MAJOR_FINGERING)[tonic] ?? C_LIKE;
  const pattern = hand === 'right' ? fingering.rh : fingering.lh;
  // More octaves: the right hand repeats the pattern from each tonic (its top finger only at the very end); the left
  // hand's tonics in the middle take the pattern's last finger, then it continues from its second note.
  const upFingers =
    hand === 'right'
      ? [...repeat(pattern.slice(0, 7), octaves - 1), ...pattern]
      : [...pattern, ...repeat(pattern.slice(1), octaves - 1)];

  return {
    notes: [...up.notes, ...[...down.notes].reverse().slice(1)],
    spelled: [...up.spelled, ...[...down.spelled].reverse().slice(1)],
    fingers: [...upFingers, ...[...upFingers].reverse().slice(1)],
    keySig: keySignatureOf(tonic, kind),
  };
}

const KIND_NAMES = {
  en: {
    major: (t: string) => `${t} major scale`,
    natural: (t: string) => `${t} natural minor scale`,
    harmonic: (t: string) => `${t} harmonic minor scale`,
    melodic: (t: string) => `${t} melodic minor scale`,
    arpeggio: (t: string) => `${t} major arpeggio`,
    'arpeggio-minor': (t: string) => `${t} minor arpeggio`,
    chromatic: (t: string) => `Chromatic scale from ${t}`,
  },
  ru: {
    major: (t: string) => `Гамма ${t} мажор`,
    natural: (t: string) => `Гамма ${t} минор (натуральный)`,
    harmonic: (t: string) => `Гамма ${t} минор (гармонический)`,
    melodic: (t: string) => `Гамма ${t} минор (мелодический)`,
    arpeggio: (t: string) => `Арпеджио ${t} мажор`,
    'arpeggio-minor': (t: string) => `Арпеджио ${t} минор`,
    chromatic: (t: string) => `Хроматическая гамма от ${t}`,
  },
};

export function scaleTitle(tonicName: string, kind: ScaleKind, lang: Lang) {
  return pick(KIND_NAMES, lang)[kind](tonicName);
}

/**
 * Transpose melody notation from one major key to another, keeping correct spelling (in G, F becomes F♯;
 * in F, B becomes B♭). Moves up to a fifth up or a fourth down, whichever is closer.
 * Natural signs are dropped (the new key decides).
 */
export function transposeNotation(notes: string, from: string, to: string): string {
  const fromIndex = LETTERS.indexOf(from[0]);
  const toIndex = LETTERS.indexOf(to[0]);
  let semitones = (((parseNote(`${to}4`) - parseNote(`${from}4`)) % 12) + 12) % 12;
  let letters = (toIndex - fromIndex + 7) % 7;
  if (semitones > 7) {
    semitones -= 12;
    letters -= 7;
  }
  return notes.replace(/\b([A-G])([#bn]?)(-?\d)\b/g, (_, letter: string, accidental: string, octave: string) => {
    const midi = parseNote(`${letter}${accidental === 'n' ? '' : accidental}${octave}`) + semitones;
    const newLetter = LETTERS[(((LETTERS.indexOf(letter) + letters) % 7) + 7) % 7];
    return spell(midi, newLetter);
  });
}
