// Two notes on the staff: is it a repeat, a step, a skip (or a 4th / 5th)? Reading by intervals.
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import { playNotes, unlockSound } from '@/components/piano/sound';
import { parseNote, toScientific, whiteKeys, type Midi } from '@/components/piano/notes';
import Staff, { type Clef } from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Steps and skips',
    instruction: 'How far is the second note from the first?',
    sizes: ['Repeat', 'Step (2nd)', 'Skip (3rd)', '4th', '5th', '6th', '7th', 'Octave'],
    up: 'up',
    down: 'down',
    same: 'same note',
    answer: (size: string, dir: string) => `${size}, ${dir}.`,
    hint: 'Line → space (or space → line) is a step. Line → line (or space → space) is a skip.',
    listen: 'Listen',
  },
  ru: {
    title: 'Шаги и скачки',
    instruction: 'На каком расстоянии вторая нота от первой?',
    sizes: ['Повтор (прима)', 'Шаг (секунда)', 'Через одну (терция)', 'Кварта', 'Квинта', 'Секста', 'Септима', 'Октава'],
    up: 'вверх',
    down: 'вниз',
    same: 'та же нота',
    answer: (size: string, dir: string) => `${size}, ${dir}.`,
    hint: 'Линейка → промежуток (или наоборот) — шаг. Линейка → линейка (промежуток → промежуток) — через одну.',
    listen: 'Послушать',
  },
};

interface Props {
  lang?: Lang;
  clef?: Exclude<Clef, 'percussion' | 'grand'>;
  /** Range of notes, e.g. "C4 G5". */
  range?: string;
  /** Largest distance to ask: 3 = up to skips, 5 = up to fifths, 8 = octave. */
  maxInterval?: 3 | 4 | 5 | 6 | 7 | 8;
}

type Question = { a: Midi; b: Midi; size: number; dir: 1 | -1 | 0 };

export default function StepsSkipsTrainer({ lang = 'en', clef = 'treble', range, maxInterval = 3 }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [low, high] = (range ?? (clef === 'bass' ? 'E2 C4' : 'C4 A5')).split(/\s+/).map(parseNote);
  const whites = whiteKeys(low, high);

  const [q, setQ] = useState<Question | null>(null);
  const [result, setResult] = useState<{ ok: boolean; picked: number } | null>(null);
  const [missed, setMissed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const makeQuestion = (previous: Question | null): Question => {
    for (;;) {
      const size = 1 + Math.floor(Math.random() * maxInterval);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const i = Math.floor(Math.random() * whites.length);
      const j = i + (size - 1) * dir;
      if (j < 0 || j >= whites.length) continue;
      const next = { a: whites[i], b: whites[j], size, dir: size === 1 ? 0 : dir } as Question;
      if (previous && previous.a === next.a && previous.b === next.b) continue;
      return next;
    }
  };

  const listen = (question: Question | null = q) => {
    if (!question) return;
    void unlockSound().then(() => {
      playNotes([question.a], 0.6);
      setTimeout(() => playNotes([question.b], 0.6), 650);
    });
  };

  const next = (previous: Question | null) => {
    setQ(makeQuestion(previous));
    setResult(null);
    setMissed(false);
  };

  useEffect(() => {
    next(null);
    return () => clearTimeout(timer.current);
  }, [maxInterval, range, clef]);

  const answer = (size: number) => {
    if (!q || result?.ok) return;
    if (size === q.size) {
      if (!missed) hit();
      setResult({ ok: true, picked: size });
      listen(q);
      timer.current = setTimeout(() => next(q), 1800);
    } else {
      if (!missed) miss();
      setMissed(true);
      setResult({ ok: false, picked: size });
    }
  };

  const dirText = q ? (q.dir === 0 ? t.same : q.dir === 1 ? t.up : t.down) : '';

  return (
    <div className={styles.trainer}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className="muted">{t.instruction}</p>

      {q && (
        <Staff
          clef={clef}
          notes={`${toScientific(q.a)}:2 ${toScientific(q.b)}:2`}
          lang={lang}
          width={240}
          states={result?.ok ? { 0: 'correct', 1: 'correct' } : {}}
        />
      )}

      <div className={styles.answers}>
        {t.sizes.slice(0, maxInterval).map((label, i) => (
          <button
            key={label}
            type="button"
            className={result?.picked === i + 1 ? (result.ok ? styles.rightAnswer : styles.wrongAnswer) : undefined}
            onClick={() => answer(i + 1)}
          >
            {label}
          </button>
        ))}
      </div>

      <p className={styles.feedback} aria-live="polite">
        {result?.ok && q && <span className={styles.ok}>{c.correct} {t.answer(t.sizes[q.size - 1], dirText)}</span>}
        {result && !result.ok && <span className={styles.bad}>{t.hint}</span>}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={() => listen()}>
          🔊 {t.listen}
        </button>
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
    </div>
  );
}
