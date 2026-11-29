// Chords: play a named chord (any inversion), name a chord you see and hear, or name its inversion.
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { playNotes, unlockSound } from '@/components/piano/sound';
import { chordName, parseChord, spellChord, voiceChord } from '@/components/piano/chords';
import { pitchClass, type Midi } from '@/components/piano/notes';
import Staff from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Chords',
    modes: { build: 'Play the chord', identify: 'Name the chord', inversion: 'Which inversion?' },
    buildInstruction: 'Play this chord — any inversion, any octave. On screen, click the keys one by one; on a MIDI keyboard, play them together.',
    identifyInstruction: 'Which chord is this? Look and listen.',
    inversionInstruction: 'Which note is at the bottom: the root, the 3rd or the 5th?',
    inversions: ['Root position', '1st inversion', '2nd inversion'],
    wrongBuild: 'Not this chord. Clear and try again — count the half steps from the root.',
    wrongName: 'Not this one. Find the root, then listen: major (bright) or minor (darker)?',
    wrongInversion: 'Not quite. Find the root (the note a 3rd + 3rd under the others), then see which note is lowest.',
    clear: 'Clear',
    listen: 'Listen',
    selected: 'Selected:',
  },
  ru: {
    title: 'Аккорды',
    modes: { build: 'Сыграй аккорд', identify: 'Назови аккорд', inversion: 'Какое обращение?' },
    buildInstruction: 'Сыграйте этот аккорд — в любом обращении и октаве. На экране нажимайте клавиши по одной, на MIDI-клавиатуре — вместе.',
    identifyInstruction: 'Что это за аккорд? Посмотрите и послушайте.',
    inversionInstruction: 'Какая нота внизу: основной тон, терция или квинта?',
    inversions: ['Основной вид', 'Секстаккорд (1-е обр.)', 'Квартсекстаккорд (2-е обр.)'],
    wrongBuild: 'Не тот аккорд. Очистите и попробуйте снова — считайте полутоны от основного тона.',
    wrongName: 'Не этот. Найдите основной тон и послушайте: мажор (светлый) или минор (темнее)?',
    wrongInversion: 'Не совсем. Найдите основной тон (нота, над которой терция + терция), затем посмотрите, какая нота нижняя.',
    clear: 'Очистить',
    listen: 'Послушать',
    selected: 'Выбрано:',
  },
};

type Mode = 'build' | 'identify' | 'inversion';

interface Props {
  lang?: Lang;
  /** Chord symbols to ask, e.g. ["C", "F", "G", "Am"]. */
  chords: string[];
  /** Modes to offer; the first is selected. */
  modes?: Mode[];
}

type Question = { symbol: string; inversion: number; notes: Midi[] };

const random = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export default function ChordTrainer({ lang = 'en', chords, modes = ['build', 'identify', 'inversion'] }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [q, setQ] = useState<Question | null>(null);
  const [selected, setSelected] = useState<Midi[]>([]);
  const [result, setResult] = useState<{ ok: boolean; text?: string } | null>(null);
  const [missed, setMissed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const makeQuestion = (previous: Question | null): Question => {
    const pool = chords.length > 1 && previous ? chords.filter((s) => s !== previous.symbol) : chords;
    const symbol = random(pool);
    const inversion = mode === 'build' ? 0 : Math.floor(Math.random() * 3);
    return { symbol, inversion, notes: voiceChord(symbol, 55, inversion) }; // around G3–C5
  };

  const listen = (question: Question | null = q) => {
    if (question) void unlockSound().then(() => playNotes(question.notes, 1.4));
  };

  const next = (previous: Question | null = q) => {
    const question = makeQuestion(previous);
    setQ(question);
    setSelected([]);
    setResult(null);
    setMissed(false);
    if (mode !== 'build') listen(question);
  };

  useEffect(() => {
    next(null);
    return () => clearTimeout(timer.current);
  }, [mode, chords.join(',')]);

  const succeed = () => {
    if (!missed) hit();
    setResult({ ok: true });
    timer.current = setTimeout(() => next(), 1300);
  };

  const fail = (text: string) => {
    if (!missed) miss();
    setMissed(true);
    setResult({ ok: false, text });
  };

  /** Does a set of keys make the asked chord (same pitch classes, nothing extra)? */
  const matches = (keys: Midi[]) => {
    if (!q) return false;
    const want = new Set(parseChord(q.symbol).pcs);
    const have = new Set(keys.map(pitchClass));
    return have.size === want.size && [...want].every((pc) => have.has(pc));
  };

  const checkBuild = (keys: Midi[]) => {
    if (!q || result?.ok) return;
    const pcs = new Set(keys.map(pitchClass));
    if (matches(keys)) succeed();
    else if (pcs.size >= parseChord(q.symbol).pcs.length) fail(t.wrongBuild);
  };

  const clickKey = (midi: Midi) => {
    if (mode !== 'build' || result?.ok) return;
    const nextSelected = selected.includes(midi) ? selected.filter((m) => m !== midi) : [...selected, midi];
    setSelected(nextSelected);
    setResult(null);
    checkBuild(nextSelected);
  };

  // MIDI: the chord counts when the held keys make it.
  const midi = useMidiInput(() => undefined);
  useEffect(() => {
    if (mode === 'build' && midi.isActive && midi.held.size >= 3) checkBuild([...midi.held]);
  }, [midi.held]);

  const answerName = (symbol: string) => {
    if (!q || result?.ok) return;
    if (symbol === q.symbol) succeed();
    else fail(t.wrongName);
  };

  const answerInversion = (inversion: number) => {
    if (!q || result?.ok) return;
    if (inversion === q.inversion) succeed();
    else fail(t.wrongInversion);
  };

  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (keyStates[note] = 'active'));
  if (mode === 'build') selected.forEach((m) => (keyStates[m] = result?.ok ? 'correct' : result ? 'wrong' : 'target'));
  else if (q) q.notes.forEach((m) => (keyStates[m] = result?.ok ? 'correct' : 'target'));

  const staffNotes = q ? `${spellChord(q.symbol, q.notes).join('+')}:4` : '';

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />

      {modes.length > 1 && (
        <div className={styles.modes}>
          {modes.map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
              {t.modes[m]}
            </button>
          ))}
        </div>
      )}

      {mode === 'build' && q && (
        <>
          <p className="muted">{t.buildInstruction}</p>
          <p className={styles.big}>
            {q.symbol} <span className={styles.stats}>({chordName(q.symbol, lang)})</span>
          </p>
        </>
      )}

      {mode !== 'build' && q && (
        <>
          <p className="muted">{mode === 'identify' ? t.identifyInstruction : t.inversionInstruction}</p>
          <Staff clef="treble" notes={staffNotes} lang={lang} width={220} />
        </>
      )}

      <Keyboard from="C3" to="B5" lang={lang} showLabels keyStates={keyStates} onKeyPress={clickKey} sound />

      {mode === 'identify' && (
        <div className={styles.answers}>
          {chords.map((symbol) => (
            <button key={symbol} type="button" onClick={() => answerName(symbol)} title={chordName(symbol, lang)}>
              {symbol}
            </button>
          ))}
        </div>
      )}

      {mode === 'inversion' && (
        <div className={styles.answers}>
          {t.inversions.map((label, i) => (
            <button key={label} type="button" onClick={() => answerInversion(i)}>
              {label}
            </button>
          ))}
        </div>
      )}

      <p className={styles.feedback} aria-live="polite">
        {result?.ok && q && (
          <span className={styles.ok}>
            {c.correct} {q.symbol} — {chordName(q.symbol, lang)}
            {mode === 'inversion' ? `, ${t.inversions[q.inversion].toLowerCase()}` : ''}
          </span>
        )}
        {result && !result.ok && <span className={styles.bad}>{result.text}</span>}
      </p>

      <div className={styles.controls}>
        {mode === 'build' && (
          <button
            type="button"
            onClick={() => {
              setSelected([]);
              setResult(null);
            }}
          >
            {t.clear}
          </button>
        )}
        {mode !== 'build' && (
          <button type="button" onClick={() => listen()}>
            🔊 {t.listen}
          </button>
        )}
        <button type="button" onClick={() => next()}>
          {c.skip}
        </button>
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

      {mode === 'build' && <MidiStatus lang={lang} midi={midi} />}
    </div>
  );
}
