// Sight-reading: a new short melody every time (in a key, in one hand). Play it straight through — a wrong note is
// marked red but you keep going, as in real sight-reading. At the end: how many notes were right, and how long it took.
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { octaveOf, pitchClass, spelledNoteName, type Midi } from '@/components/piano/notes';
import Staff from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import { buildScale } from '../scale/scales';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Sight-reading',
    instruction:
      'Look at the melody for a few seconds (key, first note, shape), then play it from start to end without stopping. Wrong notes turn red — keep going!',
    key: (name: string) => `Key: ${name} major`,
    result: (right: number, total: number, seconds: number) => `${right} of ${total} notes right, in ${seconds} s.`,
    great: 'Excellent reading!',
    good: 'Good — look ahead one note more next time.',
    keepGoing: 'Keep practising: read slowly, but never stop.',
    showKeyboard: 'Show the keyboard',
    anyOctave: 'Any octave counts',
    another: 'New melody',
  },
  ru: {
    title: 'Чтение с листа',
    instruction:
      'Посмотрите на мелодию несколько секунд (тональность, первая нота, рисунок), затем сыграйте её от начала до конца без остановок. Неверные ноты станут красными — продолжайте играть!',
    key: (name: string) => `Тональность: ${name} мажор`,
    result: (right: number, total: number, seconds: number) => `Верно ${right} из ${total} нот, за ${seconds} с.`,
    great: 'Отличное чтение!',
    good: 'Хорошо — в следующий раз смотрите на ноту дальше вперёд.',
    keepGoing: 'Продолжайте тренироваться: читайте медленно, но не останавливайтесь.',
    showKeyboard: 'Показывать клавиатуру',
    anyOctave: 'Засчитывать любую октаву',
    another: 'Новая мелодия',
  },
};

interface Props {
  lang?: Lang;
  /** Major keys to choose from, e.g. ['C', 'G', 'F']. */
  keys?: string[];
  /** Right hand (treble clef, from the tonic in octave 4) or left hand (bass clef, octave 3). */
  hand?: 'right' | 'left';
  /** Number of bars (4/4). */
  bars?: number;
  /** Only steps (true) or steps and skips (false). */
  stepsOnly?: boolean;
}

type Melody = { key: string; written: string[]; midis: Midi[]; beats: number[] };

const RHYTHMS = [
  [1, 1, 1, 1],
  [2, 1, 1],
  [1, 1, 2],
  [2, 2],
  [1, 1, 1, 1],
];

/** A random melody: starts on 1, 3 or 5, moves mostly by step inside one octave, ends on the tonic. */
function makeMelody(key: string, hand: 'right' | 'left', bars: number, stepsOnly: boolean): Melody {
  const scale = buildScale(key, 'major', hand, 1);
  const upNotes = scale.notes.slice(0, 8);
  const upWritten = scale.spelled.slice(0, 8);
  const random = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  const beats: number[] = [];
  for (let b = 0; b < bars - 1; b++) beats.push(...random(RHYTHMS));
  beats.push(4);
  const degrees: number[] = [random([0, 2, 4])];
  for (let i = 1; i < beats.length - 1; i++) {
    const moves = stepsOnly ? [-1, 1, -1, 1, 0] : [-2, -1, -1, 1, 1, 2, 0];
    const options = moves.map((m) => degrees[i - 1] + m).filter((d) => d >= 0 && d <= 7);
    degrees.push(random(options));
  }
  // End on the tonic nearer to the last note (the upper one if the melody is high).
  degrees.push(degrees.at(-1)! >= 4 ? 7 : 0);
  return { key, written: degrees.map((d) => upWritten[d]), midis: degrees.map((d) => upNotes[d]), beats };
}

export default function SightReadingTrainer({ lang = 'en', keys = ['C', 'G', 'F'], hand = 'right', bars = 4, stepsOnly = false }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [melody, setMelody] = useState<Melody | null>(null);
  const [pos, setPos] = useState(0);
  const [states, setStates] = useState<Record<number, 'correct' | 'wrong'>>({});
  const [showKeyboard, setShowKeyboard] = useState(true);
  const [anyOctave, setAnyOctave] = useState(true);
  const [seconds, setSeconds] = useState<number | null>(null);
  const started = useRef<number | null>(null);

  const next = () => {
    setMelody(makeMelody(keys[Math.floor(Math.random() * keys.length)], hand, bars, stepsOnly));
    setPos(0);
    setStates({});
    setSeconds(null);
    started.current = null;
  };

  // Random melodies only in the browser, so the server and client render the same first.
  useEffect(next, [keys.join(), hand, bars, stepsOnly]);

  const done = melody !== null && pos >= melody.midis.length;

  const play = (midi: Midi) => {
    if (!melody || done) return;
    if (started.current === null) started.current = performance.now();
    const target = melody.midis[pos];
    const right = anyOctave ? pitchClass(midi) === pitchClass(target) : midi === target;
    const nextStates = { ...states, [pos]: right ? ('correct' as const) : ('wrong' as const) };
    setStates(nextStates);
    const nextPos = pos + 1;
    setPos(nextPos);
    if (nextPos === melody.midis.length) {
      setSeconds(Math.round((performance.now() - started.current) / 1000));
      const wrong = Object.values(nextStates).filter((s) => s === 'wrong').length;
      if (wrong === 0) hit();
      else miss();
    }
  };

  const midi = useMidiInput(({ note }) => play(note));

  if (!melody) return <div className={styles.trainer} />;

  const notes = melody.written.map((w, i) => `${w}:${melody.beats[i]}`);
  // Bar lines every 4 beats.
  let beat = 0;
  const notation = notes
    .map((token, i) => {
      const prefix = beat > 0 && beat % 4 === 0 ? '| ' : '';
      beat += melody.beats[i];
      return prefix + token;
    })
    .join(' ');
  const right = Object.values(states).filter((s) => s === 'correct').length;
  const total = melody.midis.length;
  const low = Math.min(...melody.midis);
  const high = Math.max(...melody.midis);
  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((n) => (keyStates[n] = 'active'));

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className="muted">{t.instruction}</p>
      <p className={styles.prompt}>{t.key(spelledNoteName(melody.key, lang))}</p>

      <Staff
        clef={hand === 'right' ? 'treble' : 'bass'}
        time="4/4"
        keySig={melody.key}
        notes={notation}
        lang={lang}
        highlight={done ? null : pos}
        states={states}
      />

      <p className={styles.feedback} aria-live="polite">
        {done && seconds !== null && (
          <span className={right === total ? styles.ok : styles.bad}>
            {t.result(right, total, seconds)} {right === total ? t.great : right >= total - 2 ? t.good : t.keepGoing}
          </span>
        )}
      </p>

      {showKeyboard && (
        <Keyboard
          from={`C${octaveOf(low)}`}
          to={`B${Math.max(octaveOf(high), octaveOf(low) + 1)}`}
          lang={lang}
          keyStates={keyStates}
          onKeyPress={play}
        />
      )}

      <div className={styles.controls}>
        <button type="button" onClick={next}>
          {done ? c.next : t.another}
        </button>
        <label>
          <input type="checkbox" checked={showKeyboard} onChange={(e) => setShowKeyboard(e.target.checked)} /> {t.showKeyboard}
        </label>
        <label>
          <input type="checkbox" checked={anyOctave} onChange={(e) => setAnyOctave(e.target.checked)} /> {t.anyOctave}
        </label>
        <button
          type="button"
          onClick={() => {
            reset();
            next();
          }}
        >
          {c.reset}
        </button>
      </div>

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
