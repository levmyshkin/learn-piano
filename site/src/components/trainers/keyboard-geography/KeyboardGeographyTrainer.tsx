import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import {
  isBlack,
  noteName,
  noteRange,
  parseNote,
  pitchClass,
  pitchClassName,
  spokenAccidentalName,
  type Midi,
} from '@/components/piano/notes';
import { randomOther } from '../common';
import { messages } from './i18n';
import styles from '../Trainer.module.css';

type KeySet = 'white' | 'black' | 'all';

interface Props {
  lang?: Lang;
  from?: string;
  to?: string;
  /** Which keys to ask for: white keys, black keys (by sharp or flat name), or all. */
  keySet?: KeySet;
  /** Same as keySet="all". Kept for older lessons. */
  includeBlackKeys?: boolean;
  /** Ask for one exact key, e.g. C4, instead of any key with that name. */
  withOctave?: boolean;
}

type Feedback = { ok: true } | { ok: false; name: string } | null;
type Target = { midi: Midi; spelling: 'sharp' | 'flat' };

export default function KeyboardGeographyTrainer({
  lang = 'en',
  from = 'C3',
  to = 'B4',
  includeBlackKeys = false,
  keySet = includeBlackKeys ? 'all' : 'white',
  withOctave = false,
}: Props) {
  const t = pick(messages, lang);
  const pool = noteRange(parseNote(from), parseNote(to)).filter((m) =>
    keySet === 'all' ? true : keySet === 'black' ? isBlack(m) : !isBlack(m),
  );
  const matches = (a: Midi, b: Midi) => (withOctave ? a === b : pitchClass(a) === pitchClass(b));

  // The target is chosen in an effect, so the server render and the first client render match.
  const [target, setTarget] = useState<Target | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0, streak: 0 });
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [keyStates, setKeyStates] = useState<Partial<Record<Midi, KeyState>>>({});
  const [showLabels, setShowLabels] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const nextTarget = (previous: Midi | null) => {
    // Black keys are asked by their sharp name or their flat name, at random, so both get learned.
    setTarget({ midi: randomOther(pool, previous, matches), spelling: Math.random() < 0.5 ? 'sharp' : 'flat' });
    setFeedback(null);
    setKeyStates({});
  };

  useEffect(() => {
    nextTarget(null);
    return () => clearTimeout(timer.current);
  }, [keySet, withOctave]);

  const handleKey = (midi: Midi) => {
    if (target === null || feedback?.ok) return;
    clearTimeout(timer.current);

    if (matches(midi, target.midi)) {
      setScore((s) => ({ correct: s.correct + 1, total: s.total + 1, streak: s.streak + 1 }));
      setFeedback({ ok: true });
      setKeyStates({ [midi]: 'correct' });
      timer.current = setTimeout(() => nextTarget(target.midi), 700);
    } else {
      setScore((s) => ({ ...s, total: s.total + 1, streak: 0 }));
      setFeedback({ ok: false, name: noteName(midi, lang, { octave: withOctave, accidental: isBlack(midi) ? 'both' : 'sharp' }) });
      setKeyStates({ [midi]: 'wrong' });
      timer.current = setTimeout(() => setKeyStates({}), 700);
    }
  };

  const midi = useMidiInput(({ note }) => handleKey(note));

  // Keys held on the MIDI keyboard are highlighted unless they already show feedback.
  const shownStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (shownStates[note] = 'active'));
  Object.assign(shownStates, keyStates);

  const reset = () => {
    clearTimeout(timer.current);
    setScore({ correct: 0, total: 0, streak: 0 });
    nextTarget(null);
  };

  const targetIsBlack = target !== null && isBlack(target.midi);
  const targetName =
    target === null
      ? '…'
      : noteName(target.midi, lang, { octave: withOctave, accidental: target.spelling });

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <div className={styles.header}>
        <strong>{t.title}</strong>
        <span className={styles.stats}>
          {t.score(score.correct, score.total)} · {t.streak(score.streak)}
        </span>
      </div>

      <p className={styles.prompt}>
        {withOctave ? t.instructionExact : t.instruction} <span className={styles.target}>{targetName}</span>
        {targetIsBlack && (
          <span className={styles.stats}> ({spokenAccidentalName(pitchClass(target.midi), lang, target.spelling)})</span>
        )}
      </p>

      <Keyboard
        from={from}
        to={to}
        lang={lang}
        showLabels={showLabels}
        octaveMarks={withOctave}
        keyStates={shownStates}
        onKeyPress={handleKey}
      />

      <p className={styles.feedback} aria-live="polite">
        {feedback?.ok && (
          <span className={styles.ok}>
            {t.correct}
            {targetIsBlack && ` ${t.sameKey(pitchClassName(pitchClass(target.midi), lang, 'sharp'), pitchClassName(pitchClass(target.midi), lang, 'flat'))}`}
          </span>
        )}
        {feedback && !feedback.ok && <span className={styles.bad}>{t.wrong(feedback.name)}</span>}
      </p>

      <div className={styles.controls}>
        <label>
          <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} /> {t.showLabels}
        </label>
        <button type="button" onClick={() => nextTarget(target?.midi ?? null)}>
          {t.skip}
        </button>
        <button type="button" onClick={reset}>
          {t.reset}
        </button>
      </div>

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
