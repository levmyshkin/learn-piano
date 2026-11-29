import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Hands, { type FingerState, type Hand } from '@/components/piano/Hands';
import { randomOther, TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Finger numbers',
    quiz: 'Quiz',
    callout: 'Call-out',
    quizInstruction: 'Click the finger:',
    calloutInstruction: 'Put your hands on your knees or on the keys. Move the finger(s) shown — say the number out loud.',
    hand: { L: 'Left hand', R: 'Right hand' },
    both: 'Both hands',
    finger: (n: number) => `finger ${n}`,
    wrong: 'Not this one. Try again.',
    start: 'Start',
    pause: 'Pause',
    speed: 'Speed',
    seconds: (s: number) => `${s} s`,
    hint: 'Show on the picture',
  },
  ru: {
    title: 'Номера пальцев',
    quiz: 'Викторина',
    callout: 'Команды',
    quizInstruction: 'Нажмите на палец:',
    calloutInstruction: 'Положите руки на колени или на клавиши. Пошевелите показанным пальцем (пальцами) и назовите номер вслух.',
    hand: { L: 'Левая рука', R: 'Правая рука' },
    both: 'Обе руки',
    finger: (n: number) => `палец ${n}`,
    wrong: 'Не этот. Попробуйте ещё раз.',
    start: 'Старт',
    pause: 'Пауза',
    speed: 'Скорость',
    seconds: (s: number) => `${s} с`,
    hint: 'Показывать на картинке',
  },
};

interface Props {
  lang?: Lang;
  /** Start in call-out mode. */
  mode?: 'quiz' | 'callout';
}

type Finger = { hand: Hand; n: number };
type Callout = Finger[];

const ALL: Finger[] = (['L', 'R'] as Hand[]).flatMap((hand) => [1, 2, 3, 4, 5].map((n) => ({ hand, n })));
const SPEEDS = [3, 2, 1.5];

const sameFinger = (a: Finger, b: Finger) => a.hand === b.hand && a.n === b.n;

function randomCallout(previous: Callout | null): Callout {
  const r = Math.random();
  const n = 1 + Math.floor(Math.random() * 5);
  if (r < 0.2) return [{ hand: 'L', n }, { hand: 'R', n }];
  if (r < 0.4) return [{ hand: 'L', n: 1 + Math.floor(Math.random() * 5) }, { hand: 'R', n }];
  return [randomOther(ALL, previous?.length === 1 ? previous[0] : null, sameFinger)];
}

export default function FingerNumbersTrainer({ lang = 'en', mode: initialMode = 'quiz' }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [mode, setMode] = useState(initialMode);

  // Quiz
  const [target, setTarget] = useState<Finger | null>(null);
  const [states, setStates] = useState<Partial<Record<string, FingerState>>>({});
  const [wrong, setWrong] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Call-out
  const [callout, setCallout] = useState<Callout | null>(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(SPEEDS[0]);
  const [hint, setHint] = useState(true);

  const nextQuiz = (previous: Finger | null) => {
    setTarget(randomOther(ALL, previous, sameFinger));
    setStates({});
    setWrong(false);
  };

  useEffect(() => {
    nextQuiz(null);
    setCallout(randomCallout(null));
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (mode !== 'callout' || !running) return;
    const id = setInterval(() => setCallout((prev) => randomCallout(prev)), speed * 1000);
    return () => clearInterval(id);
  }, [mode, running, speed]);

  const clickFinger = (hand: Hand, n: number) => {
    if (mode !== 'quiz' || !target || states[`${target.hand}${target.n}`] === 'correct') return;
    if (hand === target.hand && n === target.n) {
      if (!wrong) hit();
      setStates({ [`${hand}${n}`]: 'correct' });
      timer.current = setTimeout(() => nextQuiz(target), 700);
    } else {
      if (!wrong) miss();
      setWrong(true);
      setStates({ [`${hand}${n}`]: 'wrong' });
    }
  };

  const calloutText = (co: Callout) => {
    if (co.length === 1) return `${t.hand[co[0].hand]} · ${co[0].n}`;
    if (co[0].n === co[1].n) return `${t.both} · ${co[0].n}`;
    return `${t.hand.L} ${co[0].n} + ${t.hand.R} ${co[1].n}`;
  };

  const calloutStates: Partial<Record<string, FingerState>> = {};
  if (hint && callout) callout.forEach((f) => (calloutStates[`${f.hand}${f.n}`] = 'target'));

  return (
    <div className={styles.trainer}>
      <TrainerHeader lang={lang} title={t.title} score={mode === 'quiz' ? score : undefined} />

      <div className={styles.modes}>
        {(['quiz', 'callout'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
            {t[m]}
          </button>
        ))}
      </div>

      {mode === 'quiz' ? (
        <>
          <p className={styles.prompt}>
            {t.quizInstruction}{' '}
            <span className={styles.target}>{target ? `${t.hand[target.hand]} · ${t.finger(target.n)}` : '…'}</span>
          </p>
          <Hands lang={lang} showNumbers={false} states={states} onFingerClick={clickFinger} />
          <p className={styles.feedback} aria-live="polite">
            {states[`${target?.hand}${target?.n}`] === 'correct' && <span className={styles.ok}>{c.correct}</span>}
            {wrong && states[`${target?.hand}${target?.n}`] !== 'correct' && <span className={styles.bad}>{t.wrong}</span>}
          </p>
          <div className={styles.controls}>
            <button type="button" onClick={() => nextQuiz(target)}>
              {c.skip}
            </button>
            <button
              type="button"
              onClick={() => {
                reset();
                nextQuiz(null);
              }}
            >
              {c.reset}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">{t.calloutInstruction}</p>
          <p className={styles.big} aria-live="polite">
            {callout ? calloutText(callout) : '…'}
          </p>
          <Hands lang={lang} showNumbers states={calloutStates} />
          <div className={styles.controls} style={{ marginTop: 16 }}>
            <button type="button" onClick={() => setRunning((r) => !r)}>
              {running ? `⏸ ${t.pause}` : `▶ ${t.start}`}
            </button>
            <span>{t.speed}:</span>
            {SPEEDS.map((s) => (
              <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)} style={speed === s ? { borderColor: 'var(--accent)' } : undefined}>
                {t.seconds(s)}
              </button>
            ))}
            <label>
              <input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} /> {t.hint}
            </label>
          </div>
        </>
      )}
    </div>
  );
}
