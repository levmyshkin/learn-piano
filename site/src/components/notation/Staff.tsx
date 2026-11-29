// Sheet music drawn with VexFlow (client-side). Uses the melody notation from piano/melody.ts.
//
//   <Staff client:visible clef="treble" time="4/4" notes="C4 D4 E4 F4 | G4:4" labels lang="en" />
//   <Staff client:visible time="4/4" notes="E4 D4 C4:2" lh="C3:4" />   ← two hands on a grand staff
//
// clef "grand" without `lh` puts notes from Middle C (C4) up on the treble staff, lower notes on the bass staff.
// clef "percussion" draws a one-line rhythm staff (pitches are ignored).
import { useEffect, useMemo, useRef } from 'react';
import type { Lang } from '@/i18n/config';
import { parseMelody, type MelodyEvent } from '@/components/piano/melody';
import { noteName, octaveOf, pitchClass } from '@/components/piano/notes';
import styles from './Staff.module.css';

export type Clef = 'treble' | 'bass' | 'grand' | 'percussion';
type NoteState = 'correct' | 'wrong' | 'current';

export interface StaffProps {
  /** Notes (right hand when `lh` is given). */
  notes: string;
  /** Left-hand notes: draws a grand staff with the right hand on top and the left hand below. */
  lh?: string;
  clef?: Clef;
  /** Time signature like "4/4". Without it, notes are drawn freely (no bars needed). */
  time?: string;
  /** Show note names under the notes. */
  labels?: boolean;
  lang?: Lang;
  /** Index of the (right-hand) event to highlight. */
  highlight?: number | null;
  /** Index of the left-hand event to highlight. */
  lhHighlight?: number | null;
  /** Colours per (right-hand) event index, e.g. { 2: 'correct', 3: 'wrong' }. */
  states?: Record<number, NoteState>;
  /** Logical width in px (the picture scales down on small screens). */
  width?: number;
  /** Text under the staff. */
  caption?: string;
  /** With a time signature, start a new line every N bars (default 4; 2 or 1 when bars are full of short notes). */
  barsPerLine?: number;
  /** Key signature: "C", "G", "D", "A", "E", "F", "Bb", "Eb". Notes in the key need no accidental. */
  keySig?: string;
  /** Show counting syllables ("1 & 2 &") under the notes instead of note names. */
  counts?: boolean;
  /** Clef of the left-hand staff (default bass) — e.g. "treble" when both hands play high. */
  lhClef?: 'treble' | 'bass';
  /** A second voice on the upper staff (stems down; the main voice's stems go up). */
  voice2?: string;
  /** Index of the second-voice event to highlight. */
  voice2Highlight?: number | null;
}

const COLORS = { current: '#2f6db0', correct: '#2e8b57', wrong: '#c0392b' } as const;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** [beats, VexFlow duration, dotted, triplet] — triplets are 3 notes in the time of 2 (1/3 or 2/3 beat each). */
const DURATIONS: [number, string, boolean, boolean][] = [
  [4, 'w', false, false],
  [3, 'h', true, false],
  [2, 'h', false, false],
  [1.5, 'q', true, false],
  [1, 'q', false, false],
  [2 / 3, 'q', false, true],
  [0.75, '8', true, false],
  [0.5, '8', false, false],
  [1 / 3, '8', false, true],
  [0.25, '16', false, false],
];

/** Chord symbol as printed: "Bbm7b5" → "B♭m7♭5", "F#" → "F♯". */
function prettyChord(symbol: string) {
  return symbol.replace(/([A-G])b/g, '$1♭').replace(/#/g, '♯').replace(/b5/g, '♭5');
}

/** VexFlow ticks in one quarter note (its resolution, 16384 per whole note). */
const TICKS_PER_BEAT = 16384 / 4;

function durationOf(beats: number): { code: string; dotted: boolean; triplet: boolean } {
  const found = DURATIONS.find(([b]) => Math.abs(b - beats) < 1e-6);
  if (!found) throw new Error(`Staff: unsupported note length ${beats} beats`);
  return { code: found[1], dotted: found[2], triplet: found[3] };
}

/** Beats (quarter notes) in one bar: 4/4 → 4, 3/4 → 3, 6/8 → 3, 3/8 → 1.5. */
export function barBeats(time: string): number {
  const [top, bottom] = time.split('/').map(Number);
  return (top * 4) / bottom;
}

/** VexFlow key like "c#/4" for a MIDI number, keeping the written spelling. */
function vexKey(midi: number, spelling: MelodyEvent['spelling']) {
  const sharpNames = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
  const flatNames = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
  const name = (spelling === 'flat' ? flatNames : sharpNames)[pitchClass(midi)];
  return `${name}/${octaveOf(midi)}`;
}

/** VexFlow key from the note as written ("E#5" → "e#/5"), so E♯ stays E♯ and doesn't become F. */
function writtenKey(written: string | undefined, midi: number, spelling: MelodyEvent['spelling']) {
  const m = written ? /^([A-Ga-g])(#|b|n)?(-?\d)$/.exec(written) : null;
  if (!m) return vexKey(midi, spelling);
  const accidental = m[2] === 'n' || !m[2] ? '' : m[2];
  return `${m[1].toLowerCase()}${accidental}/${m[3]}`;
}

/** Accidentals that each key signature puts on the letters. */
const SHARP_ORDER = ['f', 'c', 'g', 'd', 'a', 'e', 'b'];
const FLAT_ORDER = ['b', 'e', 'a', 'd', 'g', 'c', 'f'];
const sharps = (n: number) => Object.fromEntries(SHARP_ORDER.slice(0, n).map((l) => [l, '#' as const]));
const flats = (n: number) => Object.fromEntries(FLAT_ORDER.slice(0, n).map((l) => [l, 'b' as const]));
const KEY_ACCIDENTALS: Record<string, Record<string, '#' | 'b'>> = {
  C: {},
  G: sharps(1),
  D: sharps(2),
  A: sharps(3),
  E: sharps(4),
  B: sharps(5),
  'F#': sharps(6),
  'C#': sharps(7),
  F: flats(1),
  Bb: flats(2),
  Eb: flats(3),
  Ab: flats(4),
  Db: flats(5),
  Gb: flats(6),
  Cb: flats(7),
};

/** Which accidental to print for a note, given the key signature ('' = none). */
function accidentalFor(key: string, spelling: MelodyEvent['spelling'], keySig?: string): string {
  const letter = key[0];
  const written = key.includes('#') ? '#' : key.slice(1).startsWith('b') ? 'b' : '';
  const inKey = keySig ? (KEY_ACCIDENTALS[keySig]?.[letter] ?? '') : '';
  if (spelling === 'natural') return 'n';
  if (written === inKey) return '';
  return written || 'n';
}

/**
 * Counting syllables for each event: "1", "&", "2"… (rests in brackets). Handles a short first bar (pickup).
 * In x/8 time every eighth note gets a number (6/8: 1 2 3 4 5 6); triplets show "trip-let" syllables.
 */
function countsOf(events: MelodyEvent[], time?: string): string[] {
  const beatsPerBar = barBeats(time ?? '4/4');
  const unit = 4 / Number((time ?? '4/4').split('/')[1]); // quarter notes per counted beat
  const barLength = new Map<number, number>();
  events.forEach((e) => barLength.set(e.bar, (barLength.get(e.bar) ?? 0) + e.beats));
  let bar = -1;
  let pos = 0;
  return events.map((e, i) => {
    if (e.bar !== bar) {
      bar = e.bar;
      const length = barLength.get(bar) ?? beatsPerBar;
      pos = i === 0 && length < beatsPerBar ? beatsPerBar - length : 0; // pickup bar starts late
    }
    const counted = pos / unit;
    const beat = Math.floor(counted + 1e-6);
    const frac = counted - beat;
    const text =
      frac < 0.01
        ? String(beat + 1)
        : Math.abs(frac - 0.5) < 0.01
          ? '&'
          : Math.abs(frac - 0.25) < 0.01
            ? 'e'
            : Math.abs(frac - 1 / 3) < 0.01
              ? 'trip'
              : Math.abs(frac - 2 / 3) < 0.01
                ? 'let'
                : 'a';
    pos += e.beats;
    return e.midis.length ? text : `(${text})`;
  });
}

function labelOf(event: MelodyEvent, lang: Lang) {
  const accidental = event.spelling === 'flat' ? 'flat' : 'sharp';
  return event.midis.map((m) => noteName(m, lang, { accidental })).join('+');
}

export default function Staff({
  notes,
  lh,
  clef = 'treble',
  time,
  labels = false,
  lang = 'en',
  highlight = null,
  lhHighlight = null,
  states = {},
  width,
  caption,
  barsPerLine,
  keySig,
  counts = false,
  lhClef = 'bass',
  voice2,
  voice2Highlight = null,
}: StaffProps) {
  const host = useRef<HTMLDivElement>(null);
  const events = useMemo(() => parseMelody(notes), [notes]);
  const lhEvents = useMemo(() => (lh ? parseMelody(lh) : null), [lh]);
  const v2Events = useMemo(() => (voice2 ? parseMelody(voice2) : null), [voice2]);
  const stateKey = JSON.stringify(states);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const VF = await import('vexflow/bravura');
      await document.fonts.load('30px Bravura');
      if (cancelled || !host.current) return;
      draw(VF, host.current, events, lhEvents, v2Events, {
        clef: lhEvents ? 'grand' : clef,
        rhClef: clef === 'bass' ? 'bass' : 'treble',
        lhClef,
        voice2Highlight,
        time,
        labels,
        lang,
        highlight,
        lhHighlight,
        states,
        width,
        barsPerLine,
        keySig,
        counts,
      });
    })().catch((error) => console.warn('[staff] could not draw', error));
    return () => {
      cancelled = true;
    };
  }, [events, lhEvents, v2Events, clef, lhClef, time, labels, lang, highlight, lhHighlight, voice2Highlight, stateKey, width, barsPerLine, keySig, counts]);

  const grand = clef === 'grand' || !!lh;
  return (
    <figure className={styles.figure}>
      <div ref={host} className={styles.staff} style={{ minHeight: grand ? 200 : 100 }} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

type VF = typeof import('vexflow/bravura');

interface DrawOptions {
  clef: Clef;
  /** Clefs the two hands start in (grand staff with `lh`; changed by {treble}/{bass} tokens). */
  rhClef: 'treble' | 'bass';
  lhClef: 'treble' | 'bass';
  voice2Highlight: number | null;
  time?: string;
  labels: boolean;
  lang: Lang;
  highlight: number | null;
  lhHighlight: number | null;
  states: Record<number, NoteState>;
  width?: number;
  barsPerLine?: number;
  keySig?: string;
  counts: boolean;
}

/** One note (or rest) placed on a staff. */
interface Placed {
  event: MelodyEvent;
  /** Index in its voice's event list. */
  index: number;
  voice: 'rh' | 'lh' | 'rh2';
}

function draw(
  VF: VF,
  el: HTMLDivElement,
  events: MelodyEvent[],
  lhEvents: MelodyEvent[] | null,
  v2Events: MelodyEvent[] | null,
  opts: DrawOptions,
) {
  const {
    Renderer,
    Stave,
    StaveNote,
    Voice,
    Formatter,
    Accidental,
    Articulation,
    Dot,
    BarNote,
    BarlineType,
    StaveConnector,
    GhostNote,
    Curve,
    Beam,
    Fraction,
    StaveTie,
    Tuplet,
    ClefNote,
    Ornament,
    GraceNote,
    GraceNoteGroup,
  } = VF;
  type Tickable = InstanceType<VF['Tickable']>;
  type Note = InstanceType<VF['StaveNote']>;
  type StaveT = InstanceType<VF['Stave']>;
  el.innerHTML = '';

  const grand = opts.clef === 'grand';
  const percussion = opts.clef === 'percussion';
  const showCounts = opts.counts;
  const labels = (opts.labels && !percussion) || showCounts;
  const rhCounts = showCounts ? countsOf(events, opts.time) : [];
  const lhCounts = showCounts && lhEvents ? countsOf(lhEvents, opts.time) : [];
  const textOf = (p: Placed) =>
    showCounts ? (p.voice === 'lh' ? lhCounts : rhCounts)[p.index] : labelOf(p.event, opts.lang);
  // Dynamics and tempo words share a row under the upper staff.
  const hasDynamics = [...events, ...(lhEvents ?? [])].some((e) => e.dynamic || e.tempoMark);

  // Bars per line: as given, or 4 — fewer when the busiest bar has many notes (sixteenths), so they stay readable.
  const busiest = Math.max(
    ...[events, lhEvents ?? [], v2Events ?? []].map((list) => {
      const perBar = new Map<number, number>();
      list.forEach((e) => perBar.set(e.bar, (perBar.get(e.bar) ?? 0) + 1));
      return Math.max(0, ...perBar.values());
    }),
  );
  const barsPerLine = opts.barsPerLine ?? (busiest > 24 ? 1 : busiest > 12 ? 2 : 4);
  // Bars → lines of `barsPerLine` bars (only with a time signature; free notes stay on one line).
  const rh: Placed[] = events.map((event, index) => ({ event, index, voice: 'rh' }));
  const lhPlaced: Placed[] = (lhEvents ?? []).map((event, index) => ({ event, index, voice: 'lh' }));
  const rh2: Placed[] = (v2Events ?? []).map((event, index) => ({ event, index, voice: 'rh2' }));
  const twoVoices = rh2.length > 0;
  const allBars = [...new Set([...rh, ...lhPlaced, ...rh2].map((p) => p.event.bar))].sort((a, b) => a - b);
  const lineBars: number[][] = [];
  if (opts.time) {
    // A short first bar (pickup) stays on the first line together with the next `barsPerLine` bars.
    const beatsPerBar = barBeats(opts.time);
    const firstBarLength = events.filter((e) => e.bar === allBars[0]).reduce((sum, e) => sum + e.beats, 0);
    const pickup = allBars.length > 1 && firstBarLength < beatsPerBar ? 1 : 0;
    lineBars.push(allBars.slice(0, barsPerLine + pickup));
    for (let i = barsPerLine + pickup; i < allBars.length; i += barsPerLine) {
      lineBars.push(allBars.slice(i, i + barsPerLine));
    }
  } else {
    lineBars.push(allBars);
  }

  const inBars = (list: Placed[], bars: number[]) => list.filter((p) => bars.includes(p.event.bar));

  // The clef of every note: the hand's starting clef, changed by {treble}/{bass} (not in the split-by-pitch grand staff).
  const clefOf = new Map<Placed, 'treble' | 'bass'>();
  const assignClefs = (list: Placed[], start: 'treble' | 'bass') => {
    let current = start;
    for (const p of list) {
      current = p.event.clef ?? current;
      clefOf.set(p, current);
    }
  };
  assignClefs(rh, lhEvents ? opts.rhClef : opts.clef === 'bass' ? 'bass' : 'treble');
  assignClefs(lhPlaced, opts.lhClef);
  const longest = Math.max(...lineBars.map((bars) => Math.max(inBars(rh, bars).length, inBars(lhPlaced, bars).length)));
  const barsInLongest = Math.max(...lineBars.map((bars) => bars.length));
  // Chord symbols need more room per note than plain notes.
  const perNote = events.some((e) => e.chord) ? 66 : 44;
  const width = opts.width ?? Math.min(820, Math.max(260, 120 + longest * perNote + barsInLongest * 12));

  const renderer = new Renderer(el, Renderer.Backends.SVG);
  renderer.resize(width, 420 * lineBars.length + 200);
  const ctx = renderer.getContext();
  const svg = el.querySelector('svg');
  if (!svg) return;

  // Space from the treble staff's bottom line to the bass staff's top line.
  const gap = 60 + (labels ? 30 : 0) + (hasDynamics ? 26 : 0);
  let y = 0;
  let cropTop = Infinity;
  let maxY = 0;

  const addText = (x: number, ty: number, text: string, kind: 'label' | 'dynamic' | 'chord' | 'pedal' = 'label') => {
    const node = document.createElementNS(SVG_NS, 'text');
    node.setAttribute('x', String(x));
    node.setAttribute('y', String(ty));
    node.setAttribute('text-anchor', kind === 'chord' || kind === 'pedal' ? 'start' : 'middle');
    if (kind === 'dynamic' || kind === 'pedal') {
      node.setAttribute('font-size', kind === 'pedal' ? '15' : '17');
      node.setAttribute('font-family', 'Georgia, "Times New Roman", serif');
      node.setAttribute('font-style', 'italic');
      node.setAttribute('font-weight', '700');
      node.setAttribute('fill', '#111');
    } else if (kind === 'chord') {
      node.setAttribute('font-size', '16');
      node.setAttribute('font-family', 'system-ui, sans-serif');
      node.setAttribute('font-weight', '700');
      node.setAttribute('fill', '#2f4f6f');
    } else {
      node.setAttribute('font-size', '13');
      node.setAttribute('font-family', 'system-ui, sans-serif');
      node.setAttribute('fill', '#333');
    }
    node.textContent = text;
    svg.appendChild(node);
  };

  lineBars.forEach((bars, lineIndex) => {
    const lastLine = lineIndex === lineBars.length - 1;
    // Later lines: leave room above for chord symbols and fermata/ornament signs, so they don't touch the line above.
    if (lineIndex > 0) {
      const lineEvents = inBars(rh, bars).map((p) => p.event);
      y += (lineEvents.some((e) => e.chord) ? 14 : 0) + (lineEvents.some((e) => e.fermata || e.ornament) ? 18 : 0);
    }
    // A Stave's y is 40px above its top line.
    const top = new Stave(10, y, width - 20);
    const bottom = grand ? new Stave(10, top.getYForLine(4) + gap - 40, width - 20) : null;
    const lineRh = inBars(rh, bars);
    const lineLh = inBars(lhPlaced, bars);
    // Each line starts in the clef its first note is in (after any {treble}/{bass} change on the previous line).
    const topClef = grand && !lhEvents ? 'treble' : (clefOf.get(lineRh[0]) ?? opts.rhClef);
    const bottomClef = lhEvents ? (clefOf.get(lineLh[0]) ?? opts.lhClef) : 'bass';
    if (percussion) {
      // One visible line in the middle; notes sit on it (keeps the normal 5-line geometry).
      top.addClef('percussion');
      top.setConfigForLines([0, 1, 2, 3, 4].map((l) => ({ visible: l === 2 })));
    } else {
      top.addClef(topClef);
    }
    bottom?.addClef(bottomClef);
    if (opts.keySig && !percussion) {
      top.addKeySignature(opts.keySig);
      bottom?.addKeySignature(opts.keySig);
    }
    if (opts.time && lineIndex === 0) {
      top.addTimeSignature(opts.time);
      bottom?.addTimeSignature(opts.time);
    }

    // Repeat signs at the start or end of this line, and the final bar line.
    const first = lineRh[0]?.event;
    const last = lineRh.at(-1)?.event;
    const staves = bottom ? [top, bottom] : [top];
    if (first?.repeatStart) staves.forEach((s) => s.setBegBarType(BarlineType.REPEAT_BEGIN));
    if (last?.repeatEnd) staves.forEach((s) => s.setEndBarType(BarlineType.REPEAT_END));
    else if (lastLine && opts.time) staves.forEach((s) => s.setEndBarType(BarlineType.END));

    top.setContext(ctx).draw();
    if (bottom) {
      bottom.setContext(ctx).draw();
      new StaveConnector(top, bottom).setType('brace').setContext(ctx).draw();
      new StaveConnector(top, bottom).setType('singleLeft').setContext(ctx).draw();
    }

    const topItems = lineRh;
    const bottomItems = lhEvents ? lineLh : [];
    const top2Items = inBars(rh2, bars);
    const topTickables: Tickable[] = [];
    const top2Tickables: Tickable[] = [];
    const bottomTickables: Tickable[] = [];
    const labelled: { note: Note; onTop: boolean; text: string }[] = [];
    const noteOf = new Map<Placed, Note>();

    // `stem`: 1 = up, -1 = down (two voices on one staff); otherwise automatic.
    const makeNote = (p: Placed, staffClef: string, stem?: number) => {
      const { event } = p;
      const { code, dotted } = durationOf(event.beats);
      const rest = event.midis.length === 0;
      const keys = rest
        ? [staffClef === 'bass' ? 'd/3' : 'b/4']
        : percussion
          ? ['b/4']
          : event.midis.map((m, i) => writtenKey(event.written?.[i], m, event.spelling));
      // A rest filling a whole bar is written as a whole rest, in any time signature (not centred: one stave holds several bars).
      const barRest = rest && !percussion && Math.abs(event.beats - barBeats(opts.time ?? '4/4')) < 1e-6;
      const note = new StaveNote({
        // A whole rest hangs from the 4th line.
        keys: barRest ? [staffClef === 'bass' ? 'f/3' : 'd/5'] : keys,
        duration: barRest ? 'wr' : rest ? `${code}r` : code,
        clef: staffClef,
        ...(stem ? { stemDirection: stem } : { autoStem: true }),
      });
      if (barRest) {
        note.setIntrinsicTicks(event.beats * TICKS_PER_BEAT); // keep its real length for spacing
      } else if (dotted) Dot.buildAndAttach([note], { all: true });
      if (!rest && !percussion) {
        event.midis.forEach((m, i) => {
          // A natural sign belongs to the note written with "n", not to the whole chord.
          const natural = /^[A-Ga-g]n/.test(event.written?.[i] ?? '');
          const spelling = natural ? 'natural' : event.spelling === 'natural' ? 'sharp' : event.spelling;
          const accidental = accidentalFor(writtenKey(event.written?.[i], m, spelling), spelling, opts.keySig);
          if (accidental) note.addModifier(new Accidental(accidental), i);
        });
      }
      if (event.staccato && !rest) note.addModifier(new Articulation('a.'), 0);
      if (event.fermata) note.addModifier(new Articulation('a@a').setPosition(3), 0); // 3 = above
      // Ornament signs (VexFlow's names: "mordentInverted" draws the mordent with a stroke, "mordent" the short trill).
      if (event.ornament && !rest) {
        const code = { tr: 'tr', mordent: 'mordentInverted', prall: 'mordent', turn: 'turn' }[event.ornament];
        note.addModifier(new Ornament(code), event.midis.length - 1);
      }
      // A small grace note before the note: slashed for an acciaccatura, plain for an appoggiatura.
      if (event.grace && !rest) {
        const graceKey = writtenKey(event.grace.written, event.grace.midi, 'sharp');
        const grace = new GraceNote({ keys: [graceKey], duration: '8', slash: event.grace.kind === 'grace', clef: staffClef });
        const graceAccidental = accidentalFor(graceKey, /n/.test(event.grace.written.slice(1)) ? 'natural' : 'sharp', opts.keySig);
        if (graceAccidental) grace.addModifier(new Accidental(graceAccidental), 0);
        note.addModifier(new GraceNoteGroup([grace], true), 0);
      }
      let state: NoteState | undefined;
      if (p.voice === 'lh') state = p.index === opts.lhHighlight ? 'current' : undefined;
      else if (p.voice === 'rh2') state = p.index === opts.voice2Highlight ? 'current' : undefined;
      else state = p.index === opts.highlight ? 'current' : opts.states[p.index];
      if (state) note.setStyle({ fillStyle: COLORS[state], strokeStyle: COLORS[state] });
      noteOf.set(p, note);
      return note;
    };

    const ghost = (event: MelodyEvent) => {
      const { code, dotted } = durationOf(event.beats);
      return new GhostNote({ duration: code + (dotted ? 'd' : '') });
    };

    // Bar line between two notes, with repeat signs where the melody has them.
    const pushBar = (list: Tickable[], prev: MelodyEvent | undefined, next: MelodyEvent) => {
      if (!opts.time || !prev || prev.bar === next.bar) return;
      let type = BarlineType.SINGLE;
      if (prev.repeatEnd && next.repeatStart) type = BarlineType.REPEAT_BOTH;
      else if (prev.repeatEnd) type = BarlineType.REPEAT_END;
      else if (next.repeatStart) type = BarlineType.REPEAT_BEGIN;
      list.push(new BarNote(type));
    };

    if (grand && !lhEvents) {
      // One melody split between the staves by pitch.
      let prev: MelodyEvent | undefined;
      topItems.forEach((p) => {
        pushBar(topTickables, prev, p.event);
        pushBar(bottomTickables, prev, p.event);
        prev = p.event;
        const rest = p.event.midis.length === 0;
        const onTop = rest || p.event.midis.every((m) => m >= 60);
        const note = makeNote(p, onTop ? 'treble' : 'bass');
        (onTop ? topTickables : bottomTickables).push(note);
        (onTop ? bottomTickables : topTickables).push(ghost(p.event));
        if (labels && (!rest || showCounts)) labelled.push({ note, onTop, text: textOf(p) });
      });
    } else {
      const fill = (items: Placed[], list: Tickable[], lineClef: string, onTop: boolean, stem?: number) => {
        let prev: MelodyEvent | undefined;
        let current = lineClef;
        items.forEach((p) => {
          pushBar(list, prev, p.event);
          prev = p.event;
          // A clef change inside the line: a small clef before the note.
          const clef = percussion ? lineClef : (clefOf.get(p) ?? current);
          if (clef !== current) {
            list.push(new ClefNote(clef, 'small'));
            current = clef;
          }
          const note = makeNote(p, clef, stem);
          list.push(note);
          if (labels && p.voice !== 'rh2' && (p.event.midis.length || showCounts)) labelled.push({ note, onTop, text: textOf(p) });
        });
      };
      fill(topItems, topTickables, percussion ? 'percussion' : topClef, true, twoVoices ? 1 : undefined);
      if (twoVoices) fill(top2Items, top2Tickables, topClef, true, -1);
      if (lhEvents) fill(bottomItems, bottomTickables, bottomClef, false);
    }

    // Triplets: every 3 notes of 1/3 beat (or 2/3 beat) form a "3" group — must exist before beaming and formatting.
    const tuplets: InstanceType<VF['Tuplet']>[] = [];
    const lowTuplets = new Set<InstanceType<VF['Tuplet']>>(); // second voice: the "3" goes below
    if (!(grand && !lhEvents)) {
      for (const items of [topItems, bottomItems, top2Items]) {
        let group: Note[] = [];
        let groupBeats = 0;
        for (const p of items) {
          const note = noteOf.get(p);
          if (!note || !durationOf(p.event.beats).triplet) {
            group = [];
            groupBeats = 0;
            continue;
          }
          group.push(note);
          groupBeats += p.event.beats;
          if (group.length === 3) {
            if (Math.abs(groupBeats - 1) < 1e-6 || Math.abs(groupBeats - 2) < 1e-6) {
              const tuplet = new Tuplet(group, { numNotes: 3, notesOccupied: 2 });
              tuplets.push(tuplet);
              if (items === top2Items) lowTuplets.add(tuplet);
            }
            group = [];
            groupBeats = 0;
          }
        }
      }
    }

    // Beam eighth notes together beat by beat (in x/8 time: in groups of three eighths), bar by bar.
    const compound = opts.time?.endsWith('/8');
    const beams: InstanceType<VF['Beam']>[] = [];
    if (!(grand && !lhEvents)) {
      for (const items of [topItems, bottomItems, top2Items]) {
        // With two voices, beams keep the voices' stem directions (up / down).
        const stem = twoVoices && items === topItems ? 1 : items === top2Items ? -1 : undefined;
        const byBar = new Map<number, Note[]>();
        items.forEach((p) => {
          const note = noteOf.get(p);
          if (note) byBar.set(p.event.bar, [...(byBar.get(p.event.bar) ?? []), note]);
        });
        byBar.forEach((notes) => {
          if (notes.some((n) => ['8', '16'].includes(n.getDuration())))
            beams.push(
              ...Beam.generateBeams(notes, {
                groups: [compound ? new Fraction(3, 8) : new Fraction(2, 8)],
                ...(stem ? { stemDirection: stem } : {}),
              }),
            );
        });
      }
    }

    const makeVoice = (tickables: Tickable[]) =>
      new Voice({ numBeats: 4, beatValue: 4 }).setMode(Voice.Mode.SOFT).addTickables(tickables);
    const voices = [makeVoice(topTickables)];
    const voice2 = twoVoices ? makeVoice(top2Tickables) : null;
    const bottomVoice = grand ? makeVoice(bottomTickables) : null;

    const startX = Math.max(top.getNoteStartX(), bottom?.getNoteStartX() ?? 0);
    top.setNoteStartX(startX);
    bottom?.setNoteStartX(startX);
    // Join each staff's voices on their own: joined together, VexFlow treats the hands as two voices on one staff and
    // pushes the left hand's rests out of the way (below the staff). format() still lines the beats up.
    // The two voices of the upper staff are joined, so their notes and rests make room for each other.
    const formatter = new Formatter();
    formatter.joinVoices(voice2 ? [voices[0], voice2] : [voices[0]]);
    if (bottomVoice) formatter.joinVoices([bottomVoice]);
    const all = [voices[0], ...(voice2 ? [voice2] : []), ...(bottomVoice ? [bottomVoice] : [])];
    formatter.format(all, width - startX - 30);
    voices[0].draw(ctx, top);
    voice2?.draw(ctx, top);
    if (bottom && bottomVoice) bottomVoice.draw(ctx, bottom);
    beams.forEach((beam) => beam.setContext(ctx).draw());
    // Beams move a tuplet's "3" to the stem side; put it back above (below it would hit counts and note names).
    tuplets.forEach((tuplet) =>
      tuplet.setTupletLocation(lowTuplets.has(tuplet) ? Tuplet.LOCATION_BOTTOM : Tuplet.LOCATION_TOP).setContext(ctx).draw(),
    );

    // Ties: to the next note of the same hand (open at the end of the line).
    for (const items of [topItems, bottomItems, top2Items]) {
      items.forEach((p, k) => {
        if (!p.event.tie || !p.event.midis.length) return;
        const first = noteOf.get(p);
        const next = items[k + 1];
        const last = next ? noteOf.get(next) : undefined;
        const indexes = p.event.midis.map((_, i) => i);
        new StaveTie({ firstNote: first, lastNote: last, firstIndexes: indexes, lastIndexes: indexes }).setContext(ctx).draw();
      });
    }

    // Slurs (within this line).
    for (const items of [topItems, bottomItems, top2Items]) {
      let open: Note | null = null;
      for (const p of items) {
        const note = noteOf.get(p);
        if (!note) continue;
        if (p.event.slurStart) open = note;
        if (p.event.slurEnd && open && open !== note) {
          new Curve(open, note, {}).setContext(ctx).draw();
          open = null;
        }
      }
    }

    // Lowest / highest points of the notes, so labels and the picture clear ledger lines.
    const notesOf = (tickables: Tickable[]) => tickables.filter((t): t is Note => t instanceof StaveNote);
    const lowest = (stave: StaveT, tickables: Tickable[]) =>
      Math.max(stave.getYForLine(4), ...notesOf(tickables).flatMap((n) => n.getYs()));
    const topAll = [...topTickables, ...top2Tickables];
    const highestTop = Math.min(top.getYForLine(0), ...notesOf(topAll).flatMap((n) => n.getYs()));
    const hasChords = topItems.some((p) => p.event.chord);
    // Fermatas and ornament signs sit just above the notes; chord symbols go above them.
    const hasSigns = topItems.some((p) => p.event.fermata || p.event.ornament);
    // Triplet numbers sit above the beams, higher than the note heads.
    const tupletTop = Math.min(highestTop, ...tuplets.map((tuplet) => tuplet.getYPosition() - 14));
    const signRoom = hasSigns ? 20 : 0;
    if (lineIndex === 0) cropTop = Math.min(highestTop - (hasChords ? 50 : 34) - signRoom, tupletTop - 8);

    // Chord symbols above the (top) staff.
    for (const p of topItems) {
      const note = noteOf.get(p);
      if (note && p.event.chord) addText(note.getNoteHeadBeginX() - 2, highestTop - 22 - signRoom, prettyChord(p.event.chord), 'chord');
    }

    const topLow = lowest(top, topAll) + (twoVoices ? 30 : 8); // the second voice's stems point down
    const bottomLow = bottom ? lowest(bottom, bottomTickables) + 8 : 0;
    let lineBottom = bottom ? bottomLow : topLow;

    // Note names: one even row under each staff.
    const labelRowTop = topLow + 18;
    const labelRowBottom = bottomLow + 18;
    if (labels) {
      labelled.forEach(({ note, onTop, text }) => {
        const ly = onTop ? labelRowTop : labelRowBottom;
        addText((note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2, ly, text);
        lineBottom = Math.max(lineBottom, ly);
      });
    }

    // Dynamics: under the (top) staff, as in piano music.
    const dynamicY = (labels ? labelRowTop : topLow) + 24;
    for (const p of [...topItems, ...bottomItems]) {
      const note = noteOf.get(p);
      if (note && p.event.dynamic) {
        addText(note.getNoteHeadBeginX() + 4, dynamicY, p.event.dynamic, 'dynamic');
        if (!bottom) lineBottom = Math.max(lineBottom, dynamicY);
      }
      // "rit." / "a tempo" in the same row (after a dynamic at the same note).
      if (note && p.event.tempoMark) {
        const word = p.event.tempoMark === 'rit' ? 'rit.' : 'a tempo';
        addText(note.getNoteHeadBeginX() + (p.event.dynamic ? 40 : 14), dynamicY, word, 'dynamic');
        if (!bottom) lineBottom = Math.max(lineBottom, dynamicY);
      }
    }

    // Pedal marks under the lowest staff: "Ped." to press, "*" to release.
    const pedalY = lineBottom + 24;
    let pedalMarks = false;
    for (const p of [...topItems, ...bottomItems]) {
      const note = noteOf.get(p);
      if (!note) continue;
      const x = note.getNoteHeadBeginX() - 4;
      if (p.event.pedal) {
        const text = p.event.pedal === 'down' ? 'Ped.' : p.event.pedal === 'change' ? '✱ Ped.' : '✱';
        addText(p.event.pedal === 'change' ? x - 14 : x, pedalY, text, 'pedal');
        pedalMarks = true;
      }
      if (p.event.pedalUpAfter) {
        addText(Math.min(note.getNoteHeadEndX() + 16, width - 22), pedalY, '✱', 'pedal');
        pedalMarks = true;
      }
    }
    if (pedalMarks) lineBottom = pedalY;

    maxY = lineBottom;
    y = lineBottom + 24; // the next line's staff starts 40px above its top line
  });

  // Crop the picture to its content and let CSS scale it.
  const y0 = cropTop; // may be negative: high notes and triplet numbers can sit above the first staff's origin
  const height = maxY + 16 - y0;
  svg.setAttribute('viewBox', `0 ${y0} ${width} ${height}`);
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = '100%';
  svg.style.maxWidth = `${width}px`;
  svg.style.height = 'auto';
  // VexFlow sizes the container too; let it follow the page instead.
  el.style.width = '';
  el.style.height = '';
}
