// Plays written music with the piano sound, highlighting each note and showing it on a keyboard.
// One hand:   <MelodyPlayer client:visible lang="en" tempo={90} clef="treble" time="4/4"
//               notes="A#4 G#4 F#4:2 | A#4 G#4 F#4:2" fingers="4 3 2 4 3 2" />
// Two hands:  add lh="C3:4 | G2:4" (and lhFingers) — sheet music becomes a grand staff.
// Supports everything in melody.ts: repeats, dynamics (velocity), staccato (short) and slurs (legato).
import { useEffect, useMemo, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from './Keyboard';
import Staff, { type Clef } from '@/components/notation/Staff';
import { parseMelody, playOrder, timeline, type MelodyEvent } from './melody';
import { noteName, octaveOf } from './notes';
import { voiceChord } from './chords';
import { realizeOrnament } from './ornaments';
import { audioNow, scheduleNotes, unlockSound } from './sound';
import { messages } from './i18n';
import styles from './MelodyPlayer.module.css';

interface Props {
  lang?: Lang;
  /** Melody (right hand when `lh` is given) in the notation described in melody.ts. */
  notes: string;
  /** Optional finger numbers, one per note or chord. */
  fingers?: string;
  /** Left-hand part, played together with `notes`. */
  lh?: string;
  lhFingers?: string;
  /** Beats per minute. */
  tempo?: number;
  title?: string;
  /** Show the melody as sheet music on this staff (a grand staff is used automatically with `lh`). */
  clef?: Exclude<Clef, 'percussion'>;
  /** Time signature for the sheet music, e.g. "4/4". */
  time?: string;
  /** Note names under the sheet music notes. */
  labels?: boolean;
  /** Key signature for the sheet music, e.g. "G". */
  keySig?: string;
  /** Counting syllables ("1 & 2 &") under the notes. */
  counts?: boolean;
  /** Play left-hand block chords from the chord symbols ("[C]", "[G7]") in `notes`. */
  accompany?: boolean;
  /** Swing feel: pairs of eighth notes are played long–short (2/3 + 1/3 of the beat). */
  swing?: boolean;
  /** A second voice in the right hand (drawn with stems down on the upper staff, played together). */
  voice2?: string;
  /** Clef of the left-hand staff (default bass). */
  lhClef?: 'treble' | 'bass';
}

/** Swing time: an eighth note on the "&" moves from 1/2 to 2/3 of the beat. */
function swingBeat(beat: number) {
  const whole = Math.floor(beat + 1e-9);
  return Math.abs(beat - whole - 0.5) < 1e-6 ? whole + 2 / 3 : beat;
}

/** A stretch of music where the tempo is slower: speed goes from `startSpeed` to `endSpeed` (1 = the set tempo). */
interface TempoSegment {
  from: number;
  to: number;
  startSpeed: number;
  endSpeed: number;
}

/** Extra beats of time spent in `segment` up to beat `x` (speed below 1 = slower = more time). */
function extraTime(segment: TempoSegment, x: number) {
  const end = Math.min(x, segment.to);
  if (end <= segment.from) return 0;
  const span = end - segment.from;
  const slope = (segment.endSpeed - segment.startSpeed) / (segment.to - segment.from);
  // Time = ∫ 1/speed: speed changes linearly, so the integral is a logarithm (or a simple ratio if speed is constant).
  const time = Math.abs(slope) < 1e-9 ? span / segment.startSpeed : Math.log((segment.startSpeed + slope * span) / segment.startSpeed) / slope;
  return time - span;
}

type VoiceId = 'rh' | 'lh' | 'rh2' | 'acc';
interface Hit {
  voice: VoiceId;
  index: number;
  beat: number;
  event: MelodyEvent;
}

/** Fraction of the written length a note actually sounds. */
function articulation(event: MelodyEvent, next: MelodyEvent | undefined, inSlur: boolean) {
  if (event.staccato) return 0.4;
  if (inSlur || (event.slurStart && next)) return 1.02; // legato: touch the next note
  return 0.9;
}

export default function MelodyPlayer({
  lang = 'en',
  notes,
  fingers,
  lh,
  lhFingers,
  tempo = 90,
  title,
  clef,
  time,
  labels = false,
  keySig,
  counts = false,
  accompany = false,
  swing = false,
  voice2,
  lhClef,
}: Props) {
  const t = pick(messages, lang).player;
  const rhEvents = useMemo(() => parseMelody(notes, fingers), [notes, fingers]);
  const lhEvents = useMemo(() => (lh ? parseMelody(lh, lhFingers) : []), [lh, lhFingers]);
  const v2Events = useMemo(() => (voice2 ? parseMelody(voice2) : []), [voice2]);

  // All notes of both hands (and the accompaniment) in time order, with repeats expanded.
  const { hits, total, accEvents, pedalChanges, tempoSegments } = useMemo(() => {
    const list: Hit[] = [];
    let length = 0;
    for (const [voice, events] of [['rh', rhEvents], ['lh', lhEvents], ['rh2', v2Events]] as const) {
      if (!events.length) continue;
      const { steps, total: voiceTotal } = timeline(events, playOrder(events));
      steps.forEach(({ index, at }) => list.push({ voice, index, beat: at, event: events[index] }));
      length = Math.max(length, voiceTotal);
    }

    // Accompaniment: a block chord at each chord symbol, held until the next symbol.
    const acc: MelodyEvent[] = [];
    if (accompany) {
      const symbols = list.filter((h) => h.voice === 'rh' && h.event.chord);
      symbols.forEach((h, i) => {
        const end = symbols[i + 1]?.beat ?? length;
        acc.push({ ...h.event, midis: voiceChord(h.event.chord!), beats: end - h.beat, staccato: false, tie: false, velocity: h.event.velocity * 0.75 });
        list.push({ voice: 'acc', index: acc.length - 1, beat: h.beat, event: acc[acc.length - 1] });
      });
    }

    // Pedal: when it goes down/changes/up, in beats.
    const pedal: { beat: number; type: 'down' | 'change' | 'up' }[] = [];
    for (const h of list) {
      if (h.voice === 'acc') continue;
      if (h.event.pedal) pedal.push({ beat: h.beat, type: h.event.pedal });
      if (h.event.pedalUpAfter) pedal.push({ beat: h.beat + h.event.beats, type: 'up' });
    }
    pedal.sort((a, b) => a.beat - b.beat);

    list.sort((a, b) => a.beat - b.beat);

    // Tempo changes: "rit." slows down to 60 % until "a tempo" (or the end); a fermata holds its note about twice as long.
    const segments: TempoSegment[] = [];
    const marks = list.filter((h) => h.voice !== 'acc' && (h.event.tempoMark || h.event.fermata));
    marks.forEach((h) => {
      if (h.event.tempoMark === 'rit') {
        const end = marks.find((m) => m.beat > h.beat && m.event.tempoMark === 'atempo')?.beat ?? length;
        if (end > h.beat) segments.push({ from: h.beat, to: end, startSpeed: 1, endSpeed: 0.6 });
      }
      if (h.event.fermata) segments.push({ from: h.beat, to: h.beat + h.event.beats, startSpeed: 0.5, endSpeed: 0.5 });
    });
    return { hits: list, total: length, accEvents: acc, pedalChanges: pedal, tempoSegments: segments };
  }, [rhEvents, lhEvents, v2Events, accompany]);

  /** When a beat sounds, in beats at the set tempo: swing moves off-beat eighths, rit. and fermatas add time. */
  const timeOf = (beat: number) => {
    const swung = swing ? swingBeat(beat) : beat;
    return swung + tempoSegments.reduce((sum, segment) => sum + extraTime(segment, beat), 0);
  };

  /** If the pedal is down at `beat`, the beat where it is next changed or released (so notes ring until then). */
  const pedalHoldUntil = (beat: number): number | null => {
    const before = pedalChanges.filter((p) => p.beat <= beat + 1e-6).at(-1);
    if (!before || before.type === 'up') return null;
    return pedalChanges.find((p) => p.beat > beat + 1e-6)?.beat ?? total;
  };

  const [current, setCurrent] = useState<Record<VoiceId, number | null>>({ rh: null, lh: null, rh2: null, acc: null });
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(tempo);
  const [loop, setLoop] = useState(false);
  const bpmRef = useRef(bpm);
  const loopRef = useRef(loop);
  bpmRef.current = bpm;
  loopRef.current = loop;
  const run = useRef<{ interval?: ReturnType<typeof setInterval>; timeouts: ReturnType<typeof setTimeout>[] }>({ timeouts: [] });

  const allMidis = [...rhEvents, ...lhEvents, ...v2Events, ...accEvents].flatMap((e) => e.midis);
  const from = `C${octaveOf(Math.min(...allMidis))}`;
  const to = `B${octaveOf(Math.max(...allMidis))}`;

  const stop = () => {
    clearInterval(run.current.interval);
    run.current.timeouts.forEach(clearTimeout);
    run.current = { timeouts: [] };
    setPlaying(false);
    setCurrent({ rh: null, lh: null, rh2: null, acc: null });
  };

  useEffect(() => stop, []);

  /** Look-ahead scheduler: plays the piece once from audio time `start`, then loops or stops. */
  const playFrom = (start: number) => {
    const spb = 60 / bpmRef.current;
    let pointer = 0;
    const slurOpen: Record<VoiceId, boolean> = { rh: false, lh: false, rh2: false, acc: false };

    run.current.interval = setInterval(() => {
      const horizon = audioNow() + 0.2;
      while (pointer < hits.length && start + timeOf(hits[pointer].beat) * spb < horizon) {
        const hit = hits[pointer++];
        const at = start + timeOf(hit.beat) * spb;
        const events = { rh: rhEvents, lh: lhEvents, rh2: v2Events, acc: accEvents }[hit.voice];
        if (hit.event.slurStart) slurOpen[hit.voice] = true;
        const inSlur = slurOpen[hit.voice] && !hit.event.slurEnd;
        if (hit.event.slurEnd) slurOpen[hit.voice] = false;
        // A note tied from the previous one is not struck again; a tied note is held through the tie.
        const tiedFromPrevious = events[hit.index - 1]?.tie && hit.event.midis.length > 0;
        if (hit.event.midis.length && !tiedFromPrevious) {
          let beats = hit.event.beats;
          for (let k = hit.index; events[k]?.tie && events[k + 1]; k++) beats += events[k + 1].beats;
          const swungBeats = timeOf(hit.beat + beats) - timeOf(hit.beat);
          let length = swungBeats * spb * (hit.voice === 'acc' ? 0.97 : articulation(hit.event, events[hit.index + 1], inSlur));
          // With the pedal down, the note keeps ringing until the pedal changes or comes up.
          const holdUntil = pedalHoldUntil(hit.beat);
          if (holdUntil !== null) length = Math.max(length, (timeOf(holdUntil) - timeOf(hit.beat)) * spb);
          // Ornaments and grace notes sound as several short notes (in the key's scale).
          const ornament = realizeOrnament(hit.event, swungBeats * spb, keySig);
          if (ornament) ornament.forEach((step) => scheduleNotes(step.midis, step.length, at + step.at, hit.event.velocity));
          else scheduleNotes(hit.event.midis, length, at, hit.event.velocity);
        }
        const timeout = setTimeout(
          () => setCurrent((c) => ({ ...c, [hit.voice]: hit.index })),
          Math.max(0, (at - audioNow()) * 1000),
        );
        run.current.timeouts.push(timeout);
      }
      if (pointer >= hits.length && audioNow() >= start + timeOf(total) * spb) {
        clearInterval(run.current.interval);
        run.current.timeouts = [];
        if (loopRef.current) playFrom(audioNow() + 0.05);
        else stop();
      }
    }, 25);
  };

  const play = async () => {
    stop();
    await unlockSound();
    setPlaying(true);
    playFrom(audioNow() + 0.12);
  };

  const keyStates: Partial<Record<number, KeyState>> = {};
  if (current.rh !== null) rhEvents[current.rh]?.midis.forEach((m) => (keyStates[m] = 'active'));
  if (current.lh !== null) lhEvents[current.lh]?.midis.forEach((m) => (keyStates[m] = 'active'));
  if (current.rh2 !== null) v2Events[current.rh2]?.midis.forEach((m) => (keyStates[m] = 'active'));
  if (current.acc !== null) accEvents[current.acc]?.midis.forEach((m) => (keyStates[m] = 'active'));

  const chips = (events: MelodyEvent[], voice: VoiceId) => {
    const bars: { index: number; event: MelodyEvent }[][] = [];
    events.forEach((event, index) => (bars[event.bar] ??= []).push({ index, event }));
    return (
      <div className={styles.score}>
        {lh && <span className={styles.hand}>{voice === 'rh' ? t.rightHand : t.leftHand}</span>}
        {bars.map((bar, b) => (
          <div key={b} className={styles.bar}>
            {bar[0]?.event.repeatStart && <span className={styles.repeat}>𝄆</span>}
            {bar.map(({ index, event }) => {
              const accidental = event.spelling === 'flat' ? 'flat' : 'sharp';
              const name = event.midis.length
                ? event.midis.map((m) => noteName(m, lang, { accidental })).join('+')
                : t.rest;
              return (
                <span
                  key={index}
                  className={[styles.note, index === current[voice] && styles.current, !event.midis.length && styles.rest]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ minWidth: `${Math.max(event.beats, 0.5) * 2.6}em` }}
                  title={name}
                >
                  <span className={styles.main}>{event.finger ?? name}</span>
                  {event.finger && <span className={styles.sub}>{name}</span>}
                </span>
              );
            })}
            {bar.at(-1)?.event.repeatEnd && <span className={styles.repeat}>𝄇</span>}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className={styles.player}>
      <div className={styles.top}>
        <button type="button" className={styles.play} onClick={playing ? stop : play}>
          {playing ? `■ ${t.stop}` : `▶ ${t.play}`}
        </button>
        {title && <strong>{title}</strong>}
        <label className={styles.tempo}>
          {t.tempo}
          <input type="range" min={40} max={180} step={5} value={bpm} disabled={playing} onChange={(e) => setBpm(Number(e.target.value))} />
          <span>{t.bpm(bpm)}</span>
        </label>
        <label>
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> {t.loop}
        </label>
      </div>

      {(clef || lh) && (
        <Staff
          clef={clef}
          time={time}
          notes={notes}
          lh={lh}
          lang={lang}
          labels={labels}
          keySig={keySig}
          counts={counts}
          highlight={current.rh}
          lhHighlight={current.lh}
          voice2={voice2}
          voice2Highlight={current.rh2}
          lhClef={lhClef}
        />
      )}

      {chips(rhEvents, 'rh')}
      {lh && chips(lhEvents, 'lh')}

      <Keyboard from={from} to={to} lang={lang} showLabels keyStates={keyStates} />
    </div>
  );
}
