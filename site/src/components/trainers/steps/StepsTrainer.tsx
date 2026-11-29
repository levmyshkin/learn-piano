import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { isBlack, noteName, parseNote, pitchClass, type Midi } from '@/components/piano/notes';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Half step or whole step?',
    identify: 'Name the step',
    build: 'Play the step',
    identifyInstruction: 'From the yellow key to the blue key is a…',
    half: 'Half step',
    whole: 'Whole step',
    buildInstruction: (size: string, dir: string, from: string) => `Play a ${size} ${dir} from ${from}`,
    up: 'up',
    down: 'down',
    halfLower: 'half step',
    wholeLower: 'whole step',
    wrongIdentify: (right: string) => `No — it's a ${right}. Count the keys: every next key is a half step.`,
    wrongBuild: (name: string) => `That was ${name}. Try again.`,
  },
  ru: {
    title: 'Полутон или тон?',
    identify: 'Назови шаг',
    build: 'Сыграй шаг',
    identifyInstruction: 'От жёлтой клавиши до синей —',
    half: 'Полутон',
    whole: 'Тон',
    buildInstruction: (size: string, dir: string, from: string) => `Сыграйте ${size} ${dir} от ${from}`,
    up: 'вверх',
    down: 'вниз',
    halfLower: 'полутон',
    wholeLower: 'тон',
    wrongIdentify: (right: string) => `Нет — это ${right}. Считайте клавиши: каждая соседняя клавиша — полутон.`,
    wrongBuild: (name: string) => `Это ${name}. Попробуйте ещё раз.`,
  },
};

interface Props {
  lang?: Lang;
  mode?: 'identify' | 'build';
}

type Question = { start: Midi; size: 1 | 2; dir: 1 | -1 };

const FROM = 'C3';
const TO = 'B4';
const LOW = parseNote(FROM);
const HIGH = parseNote(TO);

// E–F and B–C are the tricky white-key half steps, so they come up often.
const TRICKY: Question[] = [
  { start: parseNote('E3'), size: 1, dir: 1 },
  { start: parseNote('B3'), size: 1, dir: 1 },
  { start: parseNote('F4'), size: 1, dir: -1 },
  { start: parseNote('C4'), size: 1, dir: -1 },
  { start: parseNote('E4'), size: 2, dir: 1 },
  { start: parseNote('B3'), size: 2, dir: 1 },
];

function randomQuestion(previous: Question | null): Question {
  for (;;) {
    const q: Question =
      Math.random() < 0.35
        ? TRICKY[Math.floor(Math.random() * TRICKY.length)]
        : {
            start: LOW + Math.floor(Math.random() * (HIGH - LOW + 1)),
            size: Math.random() < 0.5 ? 1 : 2,
            dir: Math.random() < 0.6 ? 1 : -1,
          };
    const end = q.start + q.size * q.dir;
    if (end < LOW || end > HIGH) continue;
    if (previous && previous.start === q.start && previous.size === q.size) continue;
    return q;
  }
}

export default function StepsTrainer({ lang = 'en', mode: initialMode = 'identify' }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [mode, setMode] = useState(initialMode);
  const [q, setQ] = useState<Question | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text?: string } | null>(null);
  const [wrongKey, setWrongKey] = useState<Midi | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [missed, setMissed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const next = (previous: Question | null) => {
    setQ(randomQuestion(previous));
    setResult(null);
    setWrongKey(null);
    setMissed(false);
  };

  useEffect(() => {
    next(null);
    return () => clearTimeout(timer.current);
  }, [mode]);

  const succeed = () => {
    if (!missed) hit();
    setResult({ ok: true });
    timer.current = setTimeout(() => next(q), 900);
  };

  const fail = (text: string) => {
    if (!missed) miss();
    setMissed(true);
    setResult({ ok: false, text });
  };

  const answerSize = (size: 1 | 2) => {
    if (!q || result?.ok) return;
    if (size === q.size) succeed();
    else fail(t.wrongIdentify(q.size === 1 ? t.halfLower : t.wholeLower));
  };

  const playKey = (midi: Midi) => {
    if (mode !== 'build' || !q || result?.ok) return;
    if (pitchClass(midi) === pitchClass(q.start + q.size * q.dir)) succeed();
    else {
      setWrongKey(midi);
      fail(t.wrongBuild(noteName(midi, lang, { accidental: isBlack(midi) ? 'both' : 'sharp' })));
    }
  };

  const midi = useMidiInput(({ note }) => playKey(note));

  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (keyStates[note] = 'active'));
  if (q) {
    const end = q.start + q.size * q.dir;
    keyStates[q.start] = 'target';
    if (mode === 'identify') keyStates[end] = result?.ok ? 'correct' : 'active';
    else if (result?.ok) keyStates[end] = 'correct';
    if (wrongKey !== null && !result?.ok) keyStates[wrongKey] = 'wrong';
  }

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />

      <div className={styles.modes}>
        {(['identify', 'build'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {t[m]}
          </button>
        ))}
      </div>

      <p className={styles.prompt}>
        {mode === 'identify'
          ? t.identifyInstruction
          : q &&
            t.buildInstruction(
              q.size === 1 ? t.halfLower : t.wholeLower,
              q.dir === 1 ? t.up : t.down,
              noteName(q.start, lang, { accidental: 'sharp' }),
            )}
      </p>

      <Keyboard from={FROM} to={TO} lang={lang} showLabels={showLabels} keyStates={keyStates} onKeyPress={playKey} />

      {mode === 'identify' && (
        <div className={styles.answers}>
          <button type="button" onClick={() => answerSize(1)}>
            {t.half}
          </button>
          <button type="button" onClick={() => answerSize(2)}>
            {t.whole}
          </button>
        </div>
      )}

      <p className={styles.feedback} aria-live="polite">
        {result?.ok && <span className={styles.ok}>{c.correct}</span>}
        {result && !result.ok && <span className={styles.bad}>{result.text}</span>}
      </p>

      <div className={styles.controls}>
        <label>
          <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} /> {c.showLabels}
        </label>
        <button type="button" onClick={() => next(q)}>
          {c.skip}
        </button>
        <button
          type="button"
          onClick={() => {
            reset();
            next(null);
          }}
        >
          {c.reset}
        </button>
      </div>

      {mode === 'build' && <MidiStatus lang={lang} midi={midi} />}
    </div>
  );
}
