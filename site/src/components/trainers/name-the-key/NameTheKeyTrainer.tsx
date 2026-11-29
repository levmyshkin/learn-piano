import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { isBlack, noteRange, parseNote, pitchClass, pitchClassName, type Midi } from '@/components/piano/notes';
import { randomOther, TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Name the key',
    instruction: 'What is the name of the yellow key? Click the name, or press the same note on your MIDI keyboard.',
    wrong: (name: string) => `Not ${name}. Try again.`,
  },
  ru: {
    title: 'Назови клавишу',
    instruction: 'Как называется жёлтая клавиша? Нажмите название или ту же ноту на MIDI-клавиатуре.',
    wrong: (name: string) => `Не ${name}. Попробуйте ещё раз.`,
  },
};

interface Props {
  lang?: Lang;
  from?: string;
  to?: string;
  includeBlackKeys?: boolean;
}

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];
const ALL_PCS = Array.from({ length: 12 }, (_, i) => i);

export default function NameTheKeyTrainer({ lang = 'en', from = 'C3', to = 'B4', includeBlackKeys = false }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const keys = noteRange(parseNote(from), parseNote(to)).filter((m) => includeBlackKeys || !isBlack(m));
  const answers = includeBlackKeys ? ALL_PCS : WHITE_PCS;

  const [target, setTarget] = useState<Midi | null>(null);
  const [result, setResult] = useState<{ pc: number; ok: boolean } | null>(null);
  const [wrongPcs, setWrongPcs] = useState<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const next = (previous: Midi | null) => {
    setTarget(randomOther(keys, previous, (a, b) => pitchClass(a) === pitchClass(b)));
    setResult(null);
    setWrongPcs([]);
  };

  useEffect(() => {
    next(null);
    return () => clearTimeout(timer.current);
  }, [includeBlackKeys]);

  const answer = (pc: number) => {
    if (target === null || result?.ok) return;
    if (pc === pitchClass(target)) {
      if (wrongPcs.length === 0) hit();
      setResult({ pc, ok: true });
      timer.current = setTimeout(() => next(target), 700);
    } else {
      if (wrongPcs.length === 0) miss();
      setResult({ pc, ok: false });
      setWrongPcs((w) => [...w, pc]);
    }
  };

  const midi = useMidiInput(({ note }) => answer(pitchClass(note)));

  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (keyStates[note] = 'active'));
  if (target !== null) keyStates[target] = result?.ok ? 'correct' : 'target';

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className={styles.prompt}>{t.instruction}</p>
      <Keyboard from={from} to={to} lang={lang} keyStates={keyStates} />

      <div className={styles.answers}>
        {answers.map((pc) => (
          <button
            key={pc}
            type="button"
            className={
              result?.ok && result.pc === pc ? styles.rightAnswer : wrongPcs.includes(pc) ? styles.wrongAnswer : undefined
            }
            onClick={() => answer(pc)}
          >
            {pitchClassName(pc, lang)}
          </button>
        ))}
      </div>

      <p className={styles.feedback} aria-live="polite">
        {result?.ok && <span className={styles.ok}>{c.correct}</span>}
        {result && !result.ok && <span className={styles.bad}>{t.wrong(pitchClassName(result.pc, lang))}</span>}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={() => next(target)}>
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

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
