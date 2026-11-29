// Ear training: higher or lower, intervals, echo (play back a short melody), chord types (major, minor,
// diminished, augmented), cadences (does the music sound finished?) and bass lines (play the lowest notes).
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { playNotes, unlockSound } from '@/components/piano/sound';
import { noteName, parseNote, pitchClass, whiteKeys, type Midi } from '@/components/piano/notes';
import { voiceChord } from '@/components/piano/chords';
import Staff from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Ear training',
    modes: { highLow: 'Higher or lower?', interval: 'Interval', echo: 'Echo', chordQuality: 'Major or minor?', cadence: 'Finished?', bass: 'Bass line', progression: 'Progression' },
    wrongProgression: (right: string) => `It was ${right}. Listen to the bass and to where the music feels at home.`,
    written: 'Here is how it is written:',
    chordTypes: 'Chord type',
    instructions: {
      highLow: 'Listen to two notes. Is the second one higher, lower or the same?',
      interval: 'Listen to two notes. How far apart are they?',
      echo: 'Listen to the short melody, then play it back on the keyboard (screen or MIDI). It starts on the yellow key.',
      chordQuality: 'Listen to the chord (played together, then one note at a time). Major or minor?',
      cadence: 'Listen to four chords. Does the music sound finished (ends on I) or unfinished (stops on V)?',
      bass: 'Listen to four chords and play their bass notes (the lowest notes) on the keyboard, in any octave. The first one is C (yellow).',
      progression: 'Listen to the chords (in C, G or F major). Which progression is it?',
      chordTypes: 'Listen to the chord (together, then one note at a time). Which type is it?',
    },
    major: 'Major',
    minor: 'Minor',
    finished: 'Finished (… V – I)',
    unfinished: 'Unfinished (… – V)',
    qualities: { major: 'Major', minor: 'Minor', dim: 'Diminished', aug: 'Augmented' },
    hints: { major: 'bright, stable', minor: 'darker, soft', dim: 'tense and small, two minor thirds', aug: 'floating, unresolved, two major thirds' },
    wrongChord: (right: string, hint: string) => `It was ${right} — ${hint}.`,
    bassWrong: (played: string) => `${played} isn't the bass of this chord. Listen to the lowest note and retry from the start.`,
    wrongCadence: (right: string) => `It was: ${right}. Listen to the last chord — does it feel like home?`,
    higher: 'Higher',
    lower: 'Lower',
    same: 'Same',
    sizes: ['Repeat', 'Step (2nd)', 'Skip (3rd)', '4th', '5th', '6th', '7th', 'Octave'],
    play: 'Play',
    replay: 'Play again',
    wrongHighLow: 'Not quite — listen again and follow the direction of the sound.',
    wrongInterval: (right: string) => `It was: ${right}. Listen again.`,
    echoWrong: (played: string, expected: string) => `You played ${played}, the melody had ${expected}. Listen again and retry.`,
    echoProgress: (n: number, total: number) => `${n} of ${total} notes`,
  },
  ru: {
    title: 'Развитие слуха',
    modes: { highLow: 'Выше или ниже?', interval: 'Интервал', echo: 'Эхо', chordQuality: 'Мажор или минор?', cadence: 'Законченно?', bass: 'Бас', progression: 'Последовательность' },
    wrongProgression: (right: string) => `Это было ${right}. Слушайте бас и где музыка чувствует себя дома.`,
    written: 'Вот как это записывается:',
    chordTypes: 'Вид аккорда',
    instructions: {
      highLow: 'Послушайте две ноты. Вторая выше, ниже или такая же?',
      interval: 'Послушайте две ноты. На каком они расстоянии?',
      echo: 'Послушайте короткую мелодию и сыграйте её на клавиатуре (на экране или MIDI). Она начинается с жёлтой клавиши.',
      chordQuality: 'Послушайте аккорд (вместе, затем по одной ноте). Мажор или минор?',
      cadence: 'Послушайте четыре аккорда. Музыка звучит законченно (конец на I) или незаконченно (остановка на V)?',
      bass: 'Послушайте четыре аккорда и сыграйте их басы (самые низкие ноты) на клавиатуре, в любой октаве. Первый — До (жёлтая клавиша).',
      progression: 'Послушайте аккорды (в До, Соль или Фа мажоре). Какая это последовательность?',
      chordTypes: 'Послушайте аккорд (вместе, затем по одной ноте). Какого он вида?',
    },
    major: 'Мажор',
    minor: 'Минор',
    finished: 'Законченно (… V – I)',
    unfinished: 'Незаконченно (… – V)',
    qualities: { major: 'Мажор', minor: 'Минор', dim: 'Уменьшённое', aug: 'Увеличенное' },
    hints: { major: 'светло, устойчиво', minor: 'темнее, мягко', dim: 'напряжённо и тесно, две малые терции', aug: 'зыбко, неустойчиво, две большие терции' },
    wrongChord: (right: string, hint: string) => `Это было: ${right} — ${hint}.`,
    bassWrong: (played: string) => `${played} — не бас этого аккорда. Слушайте самую низкую ноту и начните сначала.`,
    wrongCadence: (right: string) => `Это было: ${right}. Послушайте последний аккорд — чувствуется ли «дом»?`,
    higher: 'Выше',
    lower: 'Ниже',
    same: 'Такая же',
    sizes: ['Повтор (прима)', 'Шаг (секунда)', 'Через одну (терция)', 'Кварта', 'Квинта', 'Секста', 'Септима', 'Октава'],
    play: 'Слушать',
    replay: 'Ещё раз',
    wrongHighLow: 'Не совсем — послушайте ещё раз и следите, куда движется звук.',
    wrongInterval: (right: string) => `Это было: ${right}. Послушайте ещё раз.`,
    echoWrong: (played: string, expected: string) => `Вы сыграли ${played}, а в мелодии ${expected}. Послушайте ещё раз и повторите.`,
    echoProgress: (n: number, total: number) => `${n} из ${total} нот`,
  },
};

type Mode = 'highLow' | 'interval' | 'echo' | 'chordQuality' | 'cadence' | 'bass' | 'progression';
type Quality = 'major' | 'minor' | 'dim' | 'aug';
const SUFFIX: Record<Quality, string> = { major: '', minor: 'm', dim: 'dim', aug: 'aug' };

/** Chords of each scale degree (Roman numeral) in three keys, for the progression mode. */
const DEGREES: Record<string, Record<string, string>> = {
  C: { I: 'C', ii: 'Dm', iii: 'Em', IV: 'F', V: 'G', vi: 'Am', V7: 'G7', ii7: 'Dm7', Imaj7: 'Cmaj7' },
  G: { I: 'G', ii: 'Am', iii: 'Bm', IV: 'C', V: 'D', vi: 'Em', V7: 'D7', ii7: 'Am7', Imaj7: 'Gmaj7' },
  F: { I: 'F', ii: 'Gm', iii: 'Am', IV: 'Bb', V: 'C', vi: 'Dm', V7: 'C7', ii7: 'Gm7', Imaj7: 'Fmaj7' },
};
const PROGRESSIONS = ['I–IV–V–I', 'I–V–vi–IV', 'I–vi–IV–V', 'ii7–V7–Imaj7', 'I–IV–I–V'];
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

interface Props {
  lang?: Lang;
  /** Which modes to offer (default: all). The first one is selected. */
  modes?: Mode[];
  /** Largest interval: 3 = skips, 5 = fifths, 8 = octave. */
  maxInterval?: 3 | 4 | 5 | 6 | 7 | 8;
  /** Notes in an echo melody. */
  echoLength?: number;
  /** Chord types in the chord mode (default major and minor). */
  triads?: Quality[];
  /** Progressions to choose from in the progression mode, as Roman numerals joined by "–". */
  progressions?: string[];
  /** Echo as melodic dictation: after a correct answer, show the melody written out and wait for "Next". */
  dictation?: boolean;
}

const WHITES = whiteKeys(parseNote('C4'), parseNote('G5'));
const ECHO_RANGE = whiteKeys(parseNote('C4'), parseNote('G4')); // C position
const random = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

type Question =
  | { mode: 'highLow'; a: Midi; b: Midi }
  | { mode: 'interval'; a: Midi; b: Midi; size: number }
  | { mode: 'echo'; melody: Midi[] }
  | { mode: 'chordQuality'; notes: Midi[]; quality: Quality }
  | { mode: 'bass'; chords: Midi[][]; bass: Midi[] }
  | { mode: 'progression'; chords: Midi[][]; name: string }
  | { mode: 'cadence'; chords: Midi[][]; finished: boolean };

const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A'];
const KEYS: { I: string; IV: string; V: string }[] = [
  { I: 'C', IV: 'F', V: 'G' },
  { I: 'G', IV: 'C', V: 'D' },
  { I: 'F', IV: 'Bb', V: 'C' },
  { I: 'D', IV: 'G', V: 'A' },
];

export default function EarTrainer({
  lang = 'en',
  modes = ['highLow', 'interval', 'echo'],
  maxInterval = 3,
  echoLength = 3,
  triads = ['major', 'minor'],
  progressions = PROGRESSIONS,
  dictation = false,
}: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [q, setQ] = useState<Question | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text?: string } | null>(null);
  const [missed, setMissed] = useState(false);
  const [echoPos, setEchoPos] = useState(0);
  const [keyStates, setKeyStates] = useState<Partial<Record<Midi, KeyState>>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const makeQuestion = (m: Mode): Question => {
    if (m === 'highLow') {
      const a = random(WHITES);
      const options = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((d) => WHITES.indexOf(a) + d).filter((i) => i >= 0 && i < WHITES.length);
      return { mode: m, a, b: WHITES[random(options)] };
    }
    if (m === 'interval') {
      for (;;) {
        const size = 1 + Math.floor(Math.random() * maxInterval);
        const i = Math.floor(Math.random() * WHITES.length);
        const j = i + (size - 1) * (Math.random() < 0.5 ? 1 : -1);
        if (j >= 0 && j < WHITES.length) return { mode: m, a: WHITES[i], b: WHITES[j], size };
      }
    }
    if (m === 'chordQuality') {
      const quality = random(triads);
      return { mode: m, quality, notes: voiceChord(`${random(ROOTS)}${SUFFIX[quality]}`, 55) };
    }
    if (m === 'bass') {
      // C, then three chords from I, ii, IV, V, vi: the bass is each chord's root, under close chords in the middle.
      const symbols = ['C', ...Array.from({ length: 3 }, () => random(['F', 'G', 'Am', 'C', 'Dm']))];
      const ROOT: Record<string, Midi> = { C: 48, Dm: 50, F: 41, G: 43, Am: 45 };
      return {
        mode: m,
        bass: symbols.map((s) => ROOT[s]),
        chords: symbols.map((s) => [ROOT[s], ...voiceChord(s, 55)]),
      };
    }
    if (m === 'progression') {
      // A random key; each chord close above G3, with its root an octave lower as the bass.
      const degrees = DEGREES[random(Object.keys(DEGREES))];
      const name = random(progressions);
      const chords = name.split('–').map((numeral) => {
        const notes = voiceChord(degrees[numeral], 55);
        return [notes[0] - 12, ...notes];
      });
      return { mode: m, name, chords };
    }
    if (m === 'cadence') {
      const key = random(KEYS);
      const finished = Math.random() < 0.5;
      const order = finished ? [key.I, key.IV, key.V, key.I] : [key.I, key.V, key.IV, key.V];
      return { mode: m, finished, chords: order.map((symbol) => voiceChord(symbol, 53)) };
    }
    // Echo: mostly steps, sometimes skips, inside C position.
    const melody = [random(ECHO_RANGE)];
    while (melody.length < echoLength) {
      const i = ECHO_RANGE.indexOf(melody.at(-1)!);
      const moves = [-2, -1, -1, 1, 1, 2].map((d) => i + d).filter((k) => k >= 0 && k < ECHO_RANGE.length);
      melody.push(ECHO_RANGE[random(moves)]);
    }
    return { mode: m, melody };
  };

  const listen = (question: Question | null = q) => {
    if (!question) return;
    clearTimers();
    // A list of steps: each step is the notes played together.
    let steps: Midi[][];
    if (question.mode === 'echo') steps = question.melody.map((m) => [m]);
    else if (question.mode === 'chordQuality') steps = [question.notes, ...question.notes.map((m) => [m])];
    else if (question.mode === 'cadence' || question.mode === 'bass' || question.mode === 'progression') steps = question.chords;
    else steps = [[question.a], [question.b]];
    const gap = question.mode === 'cadence' || question.mode === 'bass' || question.mode === 'progression' ? 1000 : 700;
    void unlockSound().then(() => {
      steps.forEach((notes, i) =>
        timers.current.push(setTimeout(() => playNotes(notes, question.mode === 'cadence' || question.mode === 'bass' || question.mode === 'progression' ? 0.9 : 0.6), i * gap)),
      );
    });
  };

  const next = (m: Mode = mode) => {
    clearTimers();
    const question = makeQuestion(m);
    setQ(question);
    setResult(null);
    setMissed(false);
    setEchoPos(0);
    setKeyStates({});
    return question;
  };

  useEffect(() => {
    next(mode);
    return clearTimers;
  }, [mode, maxInterval, echoLength, triads.join()]);

  const succeed = () => {
    if (!missed) hit();
    setResult({ ok: true });
    // In dictation mode the written melody stays on screen until "Next".
    if (!(dictation && mode === 'echo')) timers.current.push(setTimeout(() => listen(next()), 1200));
  };

  const fail = (text: string) => {
    if (!missed) miss();
    setMissed(true);
    setResult({ ok: false, text });
  };

  const answerHighLow = (answer: 'higher' | 'lower' | 'same') => {
    if (q?.mode !== 'highLow' || result?.ok) return;
    const right = q.b > q.a ? 'higher' : q.b < q.a ? 'lower' : 'same';
    if (answer === right) succeed();
    else fail(t.wrongHighLow);
  };

  const answerInterval = (size: number) => {
    if (q?.mode !== 'interval' || result?.ok) return;
    if (size === q.size) succeed();
    else fail(t.wrongInterval(t.sizes[q.size - 1]));
  };

  const answerQuality = (quality: Quality) => {
    if (q?.mode !== 'chordQuality' || result?.ok) return;
    if (quality === q.quality) succeed();
    else fail(t.wrongChord(t.qualities[q.quality].toLowerCase(), t.hints[q.quality]));
  };

  const answerProgression = (name: string) => {
    if (q?.mode !== 'progression' || result?.ok) return;
    if (name === q.name) succeed();
    else fail(t.wrongProgression(q.name));
  };

  const answerCadence = (finished: boolean) => {
    if (q?.mode !== 'cadence' || result?.ok) return;
    if (finished === q.finished) succeed();
    else fail(t.wrongCadence(q.finished ? t.finished : t.unfinished));
  };

  const playKey = (midi: Midi) => {
    if ((q?.mode !== 'echo' && q?.mode !== 'bass') || result?.ok) return;
    const line = q.mode === 'echo' ? q.melody : q.bass;
    const expected = line[echoPos];
    // Echo needs the exact key; a bass line can be played in any octave.
    const right = q.mode === 'echo' ? midi === expected : pitchClass(midi) === pitchClass(expected);
    if (right) {
      setKeyStates({ [midi]: 'correct' });
      if (echoPos + 1 === line.length) succeed();
      else setEchoPos(echoPos + 1);
    } else {
      setKeyStates({ [midi]: 'wrong' });
      if (q.mode === 'bass') fail(t.bassWrong(noteName(midi, lang)));
      else fail(t.echoWrong(noteName(midi, lang, { octave: true }), noteName(expected, lang, { octave: true })));
      setEchoPos(0);
    }
  };

  const midi = useMidiInput(({ note }) => playKey(note));

  const shownStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (shownStates[note] = 'active'));
  if (q?.mode === 'echo' && echoPos === 0 && !result?.ok) shownStates[q.melody[0]] = 'target';
  if (q?.mode === 'bass' && echoPos === 0 && !result?.ok) shownStates[q.bass[0]] = 'target';
  Object.assign(shownStates, keyStates);

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />

      {modes.length > 1 && (
        <div className={styles.modes}>
          {modes.map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m === 'chordQuality' && triads.length > 2 ? t.chordTypes : t.modes[m]}
            </button>
          ))}
        </div>
      )}

      <p className="muted">{mode === 'chordQuality' && triads.length > 2 ? t.instructions.chordTypes : t.instructions[mode]}</p>

      <div className={styles.controls}>
        <button type="button" onClick={() => listen()}>
          🔊 {result || echoPos ? t.replay : t.play}
        </button>
      </div>

      {mode === 'highLow' && (
        <div className={styles.answers}>
          <button type="button" onClick={() => answerHighLow('higher')}>↑ {t.higher}</button>
          <button type="button" onClick={() => answerHighLow('same')}>= {t.same}</button>
          <button type="button" onClick={() => answerHighLow('lower')}>↓ {t.lower}</button>
        </div>
      )}

      {mode === 'interval' && (
        <div className={styles.answers}>
          {t.sizes.slice(0, maxInterval).map((label, i) => (
            <button key={label} type="button" onClick={() => answerInterval(i + 1)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === 'chordQuality' && (
        <div className={styles.answers}>
          {triads.map((quality) => (
            <button key={quality} type="button" onClick={() => answerQuality(quality)}>
              {t.qualities[quality]}
            </button>
          ))}
        </div>
      )}

      {mode === 'progression' && (
        <div className={styles.answers}>
          {progressions.map((name) => (
            <button key={name} type="button" onClick={() => answerProgression(name)}>
              {name}
            </button>
          ))}
        </div>
      )}

      {mode === 'echo' && dictation && q?.mode === 'echo' && result?.ok && (
        <>
          <p className="muted">{t.written}</p>
          <Staff clef="treble" notes={q.melody.map((m) => `${SHARP_NAMES[m % 12]}${Math.floor(m / 12) - 1}`).join(' ')} lang={lang} labels />
        </>
      )}

      {mode === 'cadence' && (
        <div className={styles.answers}>
          <button type="button" onClick={() => answerCadence(true)}>{t.finished}</button>
          <button type="button" onClick={() => answerCadence(false)}>{t.unfinished}</button>
        </div>
      )}

      {mode === 'bass' && q?.mode === 'bass' && (
        <>
          <p className={styles.stats}>{t.echoProgress(result?.ok ? q.bass.length : echoPos, q.bass.length)}</p>
          <Keyboard from="C3" to="B3" lang={lang} showLabels keyStates={shownStates} onKeyPress={playKey} />
        </>
      )}

      {mode === 'echo' && q?.mode === 'echo' && (
        <>
          <p className={styles.stats}>{t.echoProgress(result?.ok ? q.melody.length : echoPos, q.melody.length)}</p>
          <Keyboard from="C4" to="B4" lang={lang} keyStates={shownStates} onKeyPress={playKey} />
        </>
      )}

      <p className={styles.feedback} aria-live="polite">
        {result?.ok && <span className={styles.ok}>{c.correct}</span>}
        {result && !result.ok && <span className={styles.bad}>{result.text}</span>}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={() => listen(next())}>
          {c.next}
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

      {(mode === 'echo' || mode === 'bass') && <MidiStatus lang={lang} midi={midi} />}
    </div>
  );
}
