// A tiny text notation for melodies, used by MelodyPlayer and Staff.
//
//   "!mf |: (E4 F4 G4:2) | G4' F4' E4:2 :| !p C4+E4+G4:4 r:1"
//
// - A note in scientific pitch: C4, F#3, Bb2 (# or ♯ = sharp, b or ♭ = flat, n or ♮ = natural sign).
// - ":beats" sets the length (default 1). Fractions work: ":0.5" or ":1/2".
// - "+" joins notes into a chord: C4+E4+G4.
// - "r" is a rest.
// - "|" is a bar line. "|:" and ":|" are repeat signs (the player plays the part twice).
// - "!pp" "!p" "!mp" "!mf" "!f" "!ff" set the dynamic (loudness) from the next note on.
// - "(" before a note starts a slur, ")" after a note ends it (legato).
// - "'" after a note makes it staccato (short): C4' or C4:2'.
// - "~" after a note ties it to the next note (same pitch): C4:2~ C4 is held for 3 beats.
// - "[C]" "[Am]" "[G7]" before a note prints a chord symbol above it (and MelodyPlayer can accompany it).
// - "Ped" before a note presses the sustain pedal with that note (or changes it if already down);
//   "*" before a note (or at the end) releases it there.
// - "{treble}" or "{bass}" before a note changes the clef from that note on (Staff draws a small clef).
// - Ornaments before a note: "{tr}" trill, "{mordent}" (lower mordent), "{prall}" (upper mordent / short trill),
//   "{turn}"; grace notes: "{grace:D5}" (crushed, acciaccatura) or "{appo:D5}" (appoggiatura, takes half the note).
// - Tempo: "{rit}" slows down gradually from that note until "{atempo}" (or the end); "{fermata}" holds a note longer.
// Signs in braces may be attached to the note: "{tr}D5:2".
import { parseNote, type Midi } from './notes';

export type Dynamic = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

/** Key velocity (0–1) for each dynamic. */
export const DYNAMIC_VELOCITY: Record<Dynamic, number> = { pp: 0.3, p: 0.42, mp: 0.56, mf: 0.7, f: 0.85, ff: 1 };

export interface MelodyEvent {
  /** Notes to play together; empty for a rest. */
  midis: Midi[];
  beats: number;
  /** How the notes were written: keeps sharps/flats when naming them, and shows natural signs. */
  spelling: 'sharp' | 'flat' | 'natural';
  /** Each note exactly as written, e.g. "E#5", "Bb3", "Fn4" — keeps the letter for the staff (E♯ is not F). */
  written: string[];
  /** Finger number(s) to show, if given. */
  finger?: string;
  /** Index of the bar the event belongs to. */
  bar: number;
  /** Loudness 0–1 (from the current dynamic). */
  velocity: number;
  /** A dynamic mark printed at this note (where it changes). */
  dynamic?: Dynamic;
  slurStart?: boolean;
  slurEnd?: boolean;
  staccato?: boolean;
  /** Tied to the next note: the next note is not played again, this one is held longer. */
  tie?: boolean;
  /** A "|:" repeat sign comes right before this note. */
  repeatStart?: boolean;
  /** A ":|" repeat sign comes right after this note. */
  repeatEnd?: boolean;
  /** Chord symbol printed above this note, e.g. "G7". */
  chord?: string;
  /** Sustain pedal at the start of this note: pressed, changed (up and down again) or released. */
  pedal?: 'down' | 'change' | 'up';
  /** The pedal is released at the end of this (last) note. */
  pedalUpAfter?: boolean;
  /** Clef change at this note (stays until the next change). */
  clef?: 'treble' | 'bass';
  /** Ornament sign above the note (played with the notes of the key). */
  ornament?: Ornament;
  /** A small grace note before this note: acciaccatura (slashed, very short) or appoggiatura (takes half the note). */
  grace?: { midi: Midi; written: string; kind: 'grace' | 'appo' };
  /** "rit." (slow down gradually from here) or "a tempo" (back to the tempo) printed and played at this note. */
  tempoMark?: 'rit' | 'atempo';
  /** Fermata: the note is held longer than written. */
  fermata?: boolean;
}

export type Ornament = 'tr' | 'mordent' | 'prall' | 'turn';
const ORNAMENTS: Ornament[] = ['tr', 'mordent', 'prall', 'turn'];

function parseBeats(text: string | undefined): number {
  if (!text) return 1;
  const [a, b] = text.split('/');
  const value = b ? Number(a) / Number(b) : Number(a);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`Invalid beats: ${text}`);
  return value;
}

/** Parse one pitch like "F#4", "Bb3" or "Fn4" (natural). */
function parsePitch(pitch: string): { midi: Midi; spelling: MelodyEvent['spelling'] } {
  const natural = /^([A-Ga-g])[n♮](-?\d)$/.exec(pitch);
  if (natural) return { midi: parseNote(`${natural[1]}${natural[2]}`), spelling: 'natural' };
  return { midi: parseNote(pitch), spelling: /[b♭]-?\d$/.test(pitch) ? 'flat' : 'sharp' };
}

/**
 * Parse a melody. `fingers` is an optional space-separated list with one entry per note or chord
 * (rests are skipped), e.g. "4 3 2" or "1+3+5" for a chord.
 */
export function parseMelody(notes: string, fingers?: string): MelodyEvent[] {
  const fingerList = fingers?.trim().split(/\s+/) ?? [];
  const events: MelodyEvent[] = [];
  let bar = 0;
  let barOpen = false; // has the current bar got any notes yet?
  let fingerIndex = 0;
  let velocity = DYNAMIC_VELOCITY.mf;
  let pendingDynamic: Dynamic | undefined;
  let pendingRepeatStart = false;
  let pendingChord: string | undefined;
  let pendingPedal: MelodyEvent['pedal'];
  let pendingClef: MelodyEvent['clef'];
  let pendingOrnament: Ornament | undefined;
  let pendingGrace: MelodyEvent['grace'];
  let pendingTempo: MelodyEvent['tempoMark'];
  let pendingFermata = false;
  let pedalDown = false;

  const newBar = () => {
    if (barOpen) bar++;
    barOpen = false;
  };

  // "{tr}D5" may be written attached: split "{…}" signs from the note after them.
  for (const raw of notes.replace(/\}(?=\S)/g, '} ').trim().split(/\s+/)) {
    if (raw === '|') {
      newBar();
      continue;
    }
    if (raw === '|:') {
      newBar();
      pendingRepeatStart = true;
      continue;
    }
    if (raw === ':|') {
      const last = events.at(-1);
      if (last) last.repeatEnd = true;
      newBar();
      continue;
    }
    if (raw.startsWith('!')) {
      const dynamic = raw.slice(1) as Dynamic;
      if (!(dynamic in DYNAMIC_VELOCITY)) throw new Error(`Unknown dynamic: ${raw}`);
      velocity = DYNAMIC_VELOCITY[dynamic];
      pendingDynamic = dynamic;
      continue;
    }
    const chordSymbol = /^\[(.+)\]$/.exec(raw);
    if (chordSymbol) {
      pendingChord = chordSymbol[1];
      continue;
    }
    if (raw === '{treble}' || raw === '{bass}') {
      pendingClef = raw === '{bass}' ? 'bass' : 'treble';
      continue;
    }
    if (raw === '{rit}' || raw === '{atempo}') {
      pendingTempo = raw === '{rit}' ? 'rit' : 'atempo';
      continue;
    }
    if (raw === '{fermata}') {
      pendingFermata = true;
      continue;
    }
    const ornament = /^\{(\w+)\}$/.exec(raw)?.[1] as Ornament | undefined;
    if (ornament && ORNAMENTS.includes(ornament)) {
      pendingOrnament = ornament;
      continue;
    }
    const grace = /^\{(grace|appo):(.+)\}$/.exec(raw);
    if (grace) {
      const written = grace[2].replace('♯', '#').replace('♭', 'b');
      pendingGrace = { midi: parsePitch(written).midi, written, kind: grace[1] as 'grace' | 'appo' };
      continue;
    }
    if (raw === 'Ped') {
      pendingPedal = pedalDown ? 'change' : 'down';
      pedalDown = true;
      continue;
    }
    if (raw === '*') {
      pendingPedal = 'up';
      pedalDown = false;
      continue;
    }

    let token = raw;
    const slurStart = token.startsWith('(');
    if (slurStart) token = token.slice(1);
    let slurEnd = false;
    let staccato = false;
    let tie = false;
    // Suffixes in any order: ")" slur end, "'" staccato, "~" tie.
    for (;;) {
      const last = token.at(-1);
      if (last === ')') slurEnd = true;
      else if (last === "'") staccato = true;
      else if (last === '~') tie = true;
      else break;
      token = token.slice(0, -1);
    }

    const [pitch, beatsText] = token.split(':');
    const beats = parseBeats(beatsText);
    const common = {
      beats,
      bar,
      velocity,
      dynamic: pendingDynamic,
      slurStart: slurStart || undefined,
      slurEnd: slurEnd || undefined,
      staccato: staccato || undefined,
      tie: tie || undefined,
      repeatStart: pendingRepeatStart || undefined,
      chord: pendingChord,
      pedal: pendingPedal,
      clef: pendingClef,
      ornament: pendingOrnament,
      grace: pendingGrace,
      tempoMark: pendingTempo,
      fermata: pendingFermata || undefined,
    };
    pendingDynamic = undefined;
    pendingRepeatStart = false;
    pendingChord = undefined;
    pendingPedal = undefined;
    pendingClef = undefined;
    pendingOrnament = undefined;
    pendingGrace = undefined;
    pendingTempo = undefined;
    pendingFermata = false;
    barOpen = true;

    if (pitch.toLowerCase() === 'r') {
      events.push({ ...common, midis: [], spelling: 'sharp', written: [] });
      continue;
    }
    const pitches = pitch.split('+').map(parsePitch);
    const tiedFromPrevious = !!events.at(-1)?.tie && (events.at(-1)?.midis.length ?? 0) > 0;
    events.push({
      ...common,
      midis: pitches.map((p) => p.midi),
      spelling: pitches.find((p) => p.spelling !== 'sharp')?.spelling ?? 'sharp',
      written: pitch.split('+').map((p) => p.replace('♯', '#').replace('♭', 'b').replace('♮', 'n')),
      // A note tied from the previous one keeps the same finger (no new entry in `fingers`).
      finger: tiedFromPrevious ? events.at(-1)?.finger : fingerList[fingerIndex++],
    });
  }
  // A final "*" releases the pedal after the last note.
  const last = events.at(-1);
  if (pendingPedal === 'up' && last) last.pedalUpAfter = true;
  return events;
}

/** Order in which events are played, with "|: … :|" sections played twice. */
export function playOrder(events: MelodyEvent[]): number[] {
  const order: number[] = [];
  let sectionStart = 0;
  events.forEach((event, i) => {
    if (event.repeatStart) sectionStart = i;
    order.push(i);
    if (event.repeatEnd) {
      for (let k = sectionStart; k <= i; k++) order.push(k);
      sectionStart = i + 1;
    }
  });
  return order;
}

/** Beat at which each event in `order` starts, and the total length in beats. */
export function timeline(events: MelodyEvent[], order: number[]) {
  let beat = 0;
  const steps = order.map((index) => {
    const at = beat;
    beat += events[index].beats;
    return { index, at };
  });
  return { steps, total: beat };
}
