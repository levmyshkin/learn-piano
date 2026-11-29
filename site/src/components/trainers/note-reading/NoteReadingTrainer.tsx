// A note appears on the staff: name it with a button, or play the exact key (screen or MIDI keyboard).
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { playNotes } from '@/components/piano/sound';
import { isBlack, noteName, octaveOf, parseNote, pitchClass, pitchClassName, toScientific, type Midi } from '@/components/piano/notes';
import Staff, { type Clef } from '@/components/notation/Staff';
import { randomOther, TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Read the note',
    instruction: 'Name the note, or play exactly this key on the keyboard.',
    wrongName: (name: string) => `Not ${name}. Look again: line or space? Count from a landmark.`,
    wrongOctave: (name: string) => `Right name, wrong octave — you played ${name}.`,
    wrongKey: (name: string) => `That was ${name}. Try again.`,
  },
  ru: {
    title: 'Прочитай ноту',
    instruction: 'Назовите ноту или сыграйте именно эту клавишу на клавиатуре.',
    wrongName: (name: string) => `Не ${name}. Посмотрите ещё раз: линейка или промежуток? Считайте от ориентира.`,
    wrongOctave: (name: string) => `Название верное, но октава другая — вы сыграли ${name}.`,
    wrongKey: (name: string) => `Это ${name}. Попробуйте ещё раз.`,
  },
};

interface Props {
  lang?: Lang;
  clef?: Exclude<Clef, 'percussion'>;
  /** Notes to ask, e.g. "C4 G4 F3 C5". */
  notes: string;
  /** Key signature shown on the staff, e.g. "G" (F♯) or "F" (B♭). */
  keySig?: string;
}

const NATURALS = [0, 2, 4, 5, 7, 9, 11];

export default function NoteReadingTrainer({ lang = 'en', clef = 'treble', notes, keySig }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const pool = notes.trim().split(/\s+/).map(parseNote);
  const answers = pool.some(isBlack) ? Array.from({ length: 12 }, (_, i) => i) : NATURALS;

  const low = Math.min(...pool);
  const high = Math.max(...pool);

  const [target, setTarget] = useState<Midi | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text?: string } | null>(null);
  const [missed, setMissed] = useState(false);
  const [wrongKey, setWrongKey] = useState<Midi | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const next = (previous: Midi | null) => {
    setTarget(randomOther(pool, previous));
    setResult(null);
    setMissed(false);
    setWrongKey(null);
  };

  useEffect(() => {
    next(null);
    return () => clearTimeout(timer.current);
  }, [notes]);

  // Keys already sound when pressed, so only a name answer plays the note.
  const succeed = (withSound: boolean) => {
    if (!missed) hit();
    setResult({ ok: true });
    if (withSound && target !== null) playNotes([target], 0.8);
    timer.current = setTimeout(() => next(target), 900);
  };

  const fail = (text: string) => {
    if (!missed) miss();
    setMissed(true);
    setResult({ ok: false, text });
  };

  const answerName = (pc: number) => {
    if (target === null || result?.ok) return;
    if (pc === pitchClass(target)) succeed(true);
    else fail(t.wrongName(pitchClassName(pc, lang)));
  };

  const answerKey = (midi: Midi) => {
    if (target === null || result?.ok) return;
    if (midi === target) return succeed(false);
    setWrongKey(midi);
    const name = noteName(midi, lang, { octave: true, accidental: isBlack(midi) ? 'both' : 'sharp' });
    fail(pitchClass(midi) === pitchClass(target) ? t.wrongOctave(name) : t.wrongKey(name));
  };

  const midi = useMidiInput(({ note }) => answerKey(note));

  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (keyStates[note] = 'active'));
  if (wrongKey !== null && !result?.ok) keyStates[wrongKey] = 'wrong';
  if (result?.ok && target !== null) keyStates[target] = 'correct';

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className="muted">{t.instruction}</p>

      {target !== null && (
        <Staff
          clef={clef}
          notes={`${toScientific(target, keySig && ['F', 'Bb', 'Eb'].includes(keySig) ? 'flat' : 'sharp')}:4`}
          keySig={keySig}
          lang={lang}
          width={clef === 'grand' ? 260 : 220}
          states={result ? { 0: result.ok ? 'correct' : 'wrong' } : {}}
        />
      )}

      <div className={styles.answers}>
        {answers.map((pc) => (
          <button key={pc} type="button" onClick={() => answerName(pc)}>
            {pitchClassName(pc, lang)}
          </button>
        ))}
      </div>

      <p className={styles.feedback} aria-live="polite">
        {result?.ok && target !== null && (
          <span className={styles.ok}>
            {c.correct} {noteName(target, lang, { octave: true })}
          </span>
        )}
        {result && !result.ok && <span className={styles.bad}>{result.text}</span>}
      </p>

      <Keyboard
        from={`C${octaveOf(low)}`}
        to={`B${octaveOf(high)}`}
        lang={lang}
        octaveMarks
        keyStates={keyStates}
        onKeyPress={answerKey}
      />

      <div className={styles.controls} style={{ marginTop: 12 }}>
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
