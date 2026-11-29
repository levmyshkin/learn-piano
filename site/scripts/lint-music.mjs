#!/usr/bin/env node
// Checks the music written in lessons (MDX): bar lengths, finger lists, note names, chord symbols,
// two-hand alignment, rhythm patterns, and that English and Russian lessons use the same music.
//
//   npm run lint:music            → all lessons
//   npm run lint:music -- level-2 → only files whose path contains "level-2"
//
// The parsing mirrors src/components/piano/melody.ts — keep them in sync when the notation changes.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const lessonsDir = join(root, 'src', 'content', 'lessons');
const filter = process.argv[2] ?? '';

const DRAWABLE_BEATS = [4, 3, 2, 1.5, 1, 2 / 3, 0.75, 0.5, 1 / 3, 0.25];
/** Quarter-note beats in one bar: 4/4 → 4, 6/8 → 3. */
const barBeats = (time) => (Number(time.split("/")[0]) * 4) / Number(time.split("/")[1]);
const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];
const PITCH = /^([A-G])([#♯b♭n♮]?)(-?\d)$/;
const CHORD = /^([A-G])([#b♯♭]?)(maj9|maj7|m7b5|m11|m9|m7|m6|dim7|dim|aug|sus2|sus4|7sus4|add9|13|11|9|7|6|m)?(?:\/([A-G])([#b♯♭]?))?$/;
const ROMAN = /^(?:i{1,3}|iv|v|vi{0,2}|I{1,3}|IV|V|VI{0,2})[°ø+]?(?:maj7|7)?$/;
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const problems = [];
const report = (level, file, line, message) => problems.push({ level, file, line, message });

// ---------- notation parser (mirrors melody.ts) ----------

function midiOf(pitch) {
  const m = PITCH.exec(pitch);
  if (!m) return null;
  const [, letter, acc, octave] = m;
  const shift = acc === '#' || acc === '♯' ? 1 : acc === 'b' || acc === '♭' ? -1 : 0;
  return (Number(octave) + 1) * 12 + LETTER_PC[letter] + shift;
}

function parseBeats(text) {
  if (!text) return 1;
  const [a, b] = text.split('/');
  const value = b ? Number(a) / Number(b) : Number(a);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Returns { events, errors, chords, romans } where events have beats, bar, notes (midis), rest, tie. */
function parseNotation(text) {
  const events = [];
  const errors = [];
  const chords = [];
  const romans = [];
  let bar = 0;
  let barOpen = false;
  const newBar = () => {
    if (barOpen) bar++;
    barOpen = false;
  };
  for (const raw of text.replace(/\}(?=\S)/g, '} ').trim().split(/\s+/).filter(Boolean)) {
    if (raw === '|' || raw === '|:') {
      newBar();
      continue;
    }
    if (raw === ':|') {
      newBar();
      continue;
    }
    if (raw === 'Ped' || raw === '*' || /^\{(treble|bass|tr|mordent|prall|turn|rit|atempo|fermata)\}$/.test(raw)) continue;
    const grace = /^\{(grace|appo):(.+)\}$/.exec(raw);
    if (grace) {
      if (midiOf(grace[2]) === null) errors.push(`bad grace note "${grace[2]}"`);
      continue;
    }
    if (raw.startsWith('!')) {
      if (!DYNAMICS.includes(raw.slice(1))) errors.push(`unknown dynamic "${raw}"`);
      continue;
    }
    const chord = /^\[(.+)\]$/.exec(raw);
    if (chord) {
      // Roman numerals (I, ii, V7, vii°) are fine as printed labels, but can't be played as chords.
      if (CHORD.test(chord[1])) chords.push(chord[1]);
      else if (ROMAN.test(chord[1])) romans.push(chord[1]);
      else errors.push(`unknown chord symbol "${chord[1]}"`);
      continue;
    }
    let token = raw.replace(/^\(/, '');
    let tie = false;
    for (;;) {
      const last = token.at(-1);
      if (last === '~') tie = true;
      if (last === ')' || last === "'" || last === '~') token = token.slice(0, -1);
      else break;
    }
    const [pitch, beatsText] = token.split(':');
    const beats = parseBeats(beatsText);
    if (beats === null) {
      errors.push(`bad length in "${raw}"`);
      continue;
    }
    barOpen = true;
    if (pitch.toLowerCase() === 'r') {
      events.push({ beats, bar, notes: [], rest: true, tie: false, raw });
      continue;
    }
    const notes = pitch.split('+').map((p) => {
      const midi = midiOf(p);
      if (midi === null) errors.push(`bad note "${p}" in "${raw}"`);
      else if (midi < 21 || midi > 108) errors.push(`note "${p}" is outside the piano (A0–C8)`);
      return midi;
    });
    events.push({ beats, bar, notes, rest: false, tie, raw });
  }
  return { events, errors, chords, romans };
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
const near = (a, b) => Math.abs(a - b) < 1e-6;

function barLengths(events) {
  const lengths = [];
  for (const e of events) lengths[e.bar] = (lengths[e.bar] ?? 0) + e.beats;
  return lengths;
}

/** Bar lengths must match the time signature (a short first bar = pickup, then the last bar may be short too). */
function checkBars(events, time, where) {
  const beatsPerBar = barBeats(time);
  const lengths = barLengths(events);
  if (lengths.length === 0) return;
  const pickup = lengths.length > 1 && lengths[0] < beatsPerBar - 1e-6;
  lengths.forEach((length, i) => {
    if (length === undefined) return;
    const first = i === 0;
    const last = i === lengths.length - 1;
    if (near(length, beatsPerBar)) return;
    if (length > beatsPerBar + 1e-6) where('error', `bar ${i + 1} has ${length} beats, more than ${time} allows (missing "|"?)`);
    else if (first && pickup) return;
    else if (last && pickup) {
      // Ideally last bar + pickup = one full bar (a full last bar is also accepted, it's common in arrangements).
      if (!near(length + lengths[0], beatsPerBar))
        where('warning', `last bar (${length}) + pickup (${lengths[0]}) don't make a full bar of ${beatsPerBar}`);
    } else if (last) where('warning', `last bar has ${length} beats instead of ${beatsPerBar}`);
    else where('error', `bar ${i + 1} has ${length} beats instead of ${beatsPerBar}`);
  });
}

/** Finger entries: one per note/chord, skipping rests and notes tied from the previous one. */
function checkFingers(events, fingers, where, name) {
  const list = fingers.trim().split(/\s+/).filter(Boolean);
  const needing = events.filter((e, i) => !e.rest && !events[i - 1]?.tie);
  if (list.length !== needing.length) {
    where('error', `${name} has ${list.length} entries but the music has ${needing.length} notes/chords (rests and tied notes don't count)`);
    return;
  }
  list.forEach((entry, i) => {
    const parts = entry.split('+');
    if (!parts.every((p) => /^[1-5]$/.test(p) || /^1·1$/.test(p)))
      where('error', `${name}: "${entry}" is not a finger number 1–5`);
    else if (parts.length !== needing[i].notes.length)
      where('warning', `${name}: "${entry}" has ${parts.length} fingers for a ${needing[i].notes.length}-note chord (${needing[i].raw})`);
  });
}

function checkDrawable(events, where) {
  for (const e of events) {
    if (!DRAWABLE_BEATS.some((b) => near(b, e.beats)))
      where('error', `"${e.raw}": length ${e.beats} can't be drawn on the staff (use ${DRAWABLE_BEATS.join(', ')})`);
  }
}

// ---------- MDX scanning ----------

function attributes(tagText) {
  const attrs = {};
  for (const m of tagText.matchAll(/(\w+)="([^"]*)"/g)) attrs[m[1]] = m[2];
  for (const m of tagText.matchAll(/(\w+)=\{([^{}]*)\}/g)) attrs[m[1]] ??= m[2];
  if (/\bclef=/.test(tagText) === false) attrs.clef ??= undefined;
  return attrs;
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function lintFile(file) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(root, file);
  const notations = [];

  for (const m of text.matchAll(/<(MelodyPlayer|Staff|RhythmTapTrainer|RhythmDictationTrainer|NoteReadingTrainer)\b([\s\S]*?)\/>/g)) {
    const [, component, body] = m;
    const line = lineOf(text, m.index);
    const where = (level, message) => report(level, rel, line, `${component}: ${message}`);
    const attrs = attributes(body);

    if (component === 'NoteReadingTrainer') {
      for (const p of (attrs.notes ?? '').split(/\s+/).filter(Boolean)) if (midiOf(p) === null) where('error', `bad note "${p}"`);
      notations.push(attrs.notes ?? '');
      continue;
    }

    if (component === 'RhythmTapTrainer' || component === 'RhythmDictationTrainer') {
      const time = attrs.time ?? '4/4';
      const block = /patterns=\{\[([\s\S]*?)\]\}/.exec(body)?.[1] ?? '';
      for (const p of block.matchAll(/"([^"]*)"/g)) {
        const { events, errors } = parseNotation(p[1]);
        errors.forEach((e) => where('error', `pattern "${p[1]}": ${e}`));
        const lengths = barLengths(events);
        lengths.forEach((length, i) => {
          if (!near(length, barBeats(time)))
            where('error', `pattern "${p[1]}": bar ${i + 1} has ${length} beats (patterns need full bars of ${time})`);
        });
        checkDrawable(events, where);
        notations.push(p[1]);
      }
      continue;
    }

    // MelodyPlayer / Staff
    const notes = attrs.notes;
    if (!notes) {
      where('error', 'missing notes="…"');
      continue;
    }
    const rh = parseNotation(notes);
    rh.errors.forEach((e) => where('error', e));
    if (/\baccompany\b/.test(body)) {
      if (rh.romans.length) where('error', `accompany can't play Roman numerals (${rh.romans.join(', ')}) — use chord symbols like [C]`);
      if (!rh.chords.length) where('warning', 'accompany is set but there are no chord symbols like [C]');
    }
    const showsStaff = component === 'Staff' || attrs.clef !== undefined || attrs.lh !== undefined;
    if (showsStaff) checkDrawable(rh.events, where);
    if (attrs.time) checkBars(rh.events, attrs.time, where);
    if (attrs.fingers !== undefined) checkFingers(rh.events, attrs.fingers, where, 'fingers');
    notations.push(notes);

    if (attrs.lh) {
      const lh = parseNotation(attrs.lh);
      lh.errors.forEach((e) => where('error', `lh: ${e}`));
      if (showsStaff) checkDrawable(lh.events, where);
      if (attrs.time) checkBars(lh.events, attrs.time, (level, msg) => where(level, `lh: ${msg}`));
      if (attrs.lhFingers !== undefined) checkFingers(lh.events, attrs.lhFingers, where, 'lhFingers');
      const rhBeats = sum(rh.events.map((e) => e.beats));
      const lhBeats = sum(lh.events.map((e) => e.beats));
      if (!near(rhBeats, lhBeats)) where('error', `right hand lasts ${rhBeats} beats but the left hand ${lhBeats}`);
      notations.push(attrs.lh);
    } else if (attrs.lhFingers) {
      where('warning', 'lhFingers without lh');
    }

    if (attrs.voice2) {
      const v2 = parseNotation(attrs.voice2);
      v2.errors.forEach((e) => where('error', `voice2: ${e}`));
      checkDrawable(v2.events, where);
      if (attrs.time) checkBars(v2.events, attrs.time, (level, msg) => where(level, `voice2: ${msg}`));
      const rhBeats = sum(rh.events.map((e) => e.beats));
      const v2Beats = sum(v2.events.map((e) => e.beats));
      if (!near(rhBeats, v2Beats)) where('error', `the main voice lasts ${rhBeats} beats but voice2 ${v2Beats}`);
      notations.push(attrs.voice2);
    }
  }
  return notations;
}

// ---------- run ----------

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : entry.name.endsWith('.mdx') ? [path] : [];
  });
}

const files = walk(lessonsDir).filter((f) => f.includes(filter));
const music = new Map();
for (const file of files) music.set(file, lintFile(file));

// English and Russian lessons should contain exactly the same music.
for (const file of files) {
  const parts = relative(lessonsDir, file).split(sep);
  if (parts[0] !== 'en') continue;
  const ruFile = join(lessonsDir, 'ru', ...parts.slice(1));
  if (!music.has(ruFile)) continue;
  const en = music.get(file);
  const ru = music.get(ruFile);
  const rel = relative(root, ruFile);
  if (en.length !== ru.length) {
    report('warning', rel, 1, `has ${ru.length} music examples, the English lesson has ${en.length}`);
  } else {
    en.forEach((notation, i) => {
      if (notation !== ru[i]) report('warning', rel, 1, `music example ${i + 1} differs from the English lesson`);
    });
  }
}

const errors = problems.filter((p) => p.level === 'error');
const warnings = problems.filter((p) => p.level === 'warning');
for (const p of problems) console.log(`${p.level === 'error' ? '✗' : '!'} ${p.file}:${p.line}  ${p.message}`);
console.log(`\nlint:music — ${files.length} lesson files, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
