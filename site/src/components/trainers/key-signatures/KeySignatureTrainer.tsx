// Name the key from its key signature: a staff shows sharps or flats, you choose the major (or relative minor) key.
// Answer with the buttons or by playing the key's tonic on a MIDI keyboard.
import { useEffect, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { parseNote, pitchClass, spelledNoteName } from '@/components/piano/notes';
import Staff from '@/components/notation/Staff';
import { randomOther, TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

/** Major keys in circle-of-fifths order, with their signature (+ sharps, − flats) and relative minor. */
const KEYS: { major: string; sig: number; minor: string }[] = [
  { major: 'C', sig: 0, minor: 'A' },
  { major: 'G', sig: 1, minor: 'E' },
  { major: 'D', sig: 2, minor: 'B' },
  { major: 'A', sig: 3, minor: 'F#' },
  { major: 'E', sig: 4, minor: 'C#' },
  { major: 'B', sig: 5, minor: 'G#' },
  { major: 'F#', sig: 6, minor: 'D#' },
  { major: 'C#', sig: 7, minor: 'A#' },
  { major: 'F', sig: -1, minor: 'D' },
  { major: 'Bb', sig: -2, minor: 'G' },
  { major: 'Eb', sig: -3, minor: 'C' },
  { major: 'Ab', sig: -4, minor: 'F' },
  { major: 'Db', sig: -5, minor: 'Bb' },
  { major: 'Gb', sig: -6, minor: 'Eb' },
  { major: 'Cb', sig: -7, minor: 'Ab' },
];
const SHARPS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLATS = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
const spelledName = spelledNoteName;

const messages = {
  en: {
    title: (minor: boolean): string => (minor ? 'Key signatures: minor keys' : 'Key signatures: major keys'),
    instruction: (minor: boolean) =>
      `Which ${minor ? 'minor' : 'major'} key has this key signature? Click it, or play its first note (the tonic) on your MIDI keyboard.`,
    keyName: (tonic: string, minor: boolean) => `${tonic} ${minor ? 'minor' : 'major'}`,
    count: (n: number, sharp: boolean) => `${n} ${sharp ? 'sharp' : 'flat'}${n === 1 ? '' : 's'}`,
    noSig: 'No sharps or flats: C major.',
    sharps: (list: string, last: string, key: string) =>
      `${list}: the last sharp is ${last}, a half step higher is ${key} → ${key} major.`,
    oneFlat: 'One flat (B♭): F major — remember this one.',
    flats: (list: string, key: string) => `${list}: the second-to-last flat is ${key} → ${key} major.`,
    relative: (major: string, minor: string) => `Its relative minor is 3 half steps lower: ${minor} minor (same signature as ${major} major).`,
    wrong: (name: string) => `Not ${name}. Try again.`,
  },
  ru: {
    title: (minor: boolean) => (minor ? 'Ключевые знаки: минорные тональности' : 'Ключевые знаки: мажорные тональности'),
    instruction: (minor: boolean) =>
      `У какой ${minor ? 'минорной' : 'мажорной'} тональности такие ключевые знаки? Нажмите её или сыграйте её первую ноту (тонику) на MIDI-клавиатуре.`,
    keyName: (tonic: string, minor: boolean) => `${minor ? tonic.toLowerCase() : tonic} ${minor ? 'минор' : 'мажор'}`,
    count: (n: number, sharp: boolean) =>
      `${n} ${sharp ? (n === 1 ? 'диез' : n < 5 ? 'диеза' : 'диезов') : n === 1 ? 'бемоль' : n < 5 ? 'бемоля' : 'бемолей'}`,
    noSig: 'Нет ни диезов, ни бемолей: До мажор.',
    sharps: (list: string, last: string, key: string) =>
      `${list}: последний диез — ${last}, на полтона выше — ${key} → ${key} мажор.`,
    oneFlat: 'Один бемоль (Си♭): Фа мажор — его нужно просто запомнить.',
    flats: (list: string, key: string) => `${list}: предпоследний бемоль — ${key} → ${key} мажор.`,
    relative: (major: string, minor: string) =>
      `Параллельный минор на 3 полутона ниже: ${minor.toLowerCase()} минор (те же знаки, что у ${major} мажора).`,
    wrong: (name: string) => `Не ${name}. Попробуйте ещё раз.`,
  },
};

interface Props {
  lang?: Lang;
  /** Ask for the relative minor instead of the major key. */
  minor?: boolean;
  /** Major keys to ask about (their signatures), e.g. ['C', 'G', 'D', 'F']. Default: all 15. */
  keys?: string[];
  clefs?: ('treble' | 'bass')[];
}

type Question = { key: (typeof KEYS)[number]; clef: 'treble' | 'bass' };

export default function KeySignatureTrainer({ lang = 'en', minor = false, keys, clefs = ['treble', 'bass'] }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const pool = KEYS.filter((k) => !keys || keys.includes(k.major));
  const tonicOf = (k: (typeof KEYS)[number]) => (minor ? k.minor : k.major);

  const [question, setQuestion] = useState<Question | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);

  const next = (previous: Question | null) => {
    const key = randomOther(pool, previous?.key);
    setQuestion({ key, clef: clefs[Math.floor(Math.random() * clefs.length)] });
    setWrong([]);
    setSolved(false);
  };

  useEffect(() => next(null), [minor, keys?.join(), clefs.join()]);

  const answer = (major: string) => {
    if (!question || solved) return;
    if (major === question.key.major) {
      if (wrong.length === 0) hit();
      setSolved(true);
    } else if (!wrong.includes(major)) {
      if (wrong.length === 0) miss();
      setWrong((w) => [...w, major]);
    }
  };

  // MIDI: the tonic's pitch class answers (enharmonic keys share a pitch, but only one of them is the question).
  const midi = useMidiInput(({ note }) => {
    if (!question) return;
    const pc = pitchClass(note);
    const target = pitchClass(parseNote(`${tonicOf(question.key)}4`));
    const chosen = pc === target ? question.key : pool.find((k) => pitchClass(parseNote(`${tonicOf(k)}4`)) === pc);
    if (chosen) answer(chosen.major);
  });

  const explain = (k: (typeof KEYS)[number]) => {
    const n = Math.abs(k.sig);
    const name = spelledName(k.major, lang);
    let text: string;
    if (n === 0) text = t.noSig;
    else if (k.sig > 0) {
      const list = SHARPS.slice(0, n).map((s) => spelledName(`${s}#`, lang)).join(' ');
      text = t.sharps(`${t.count(n, true)} (${list})`, spelledName(`${SHARPS[n - 1]}#`, lang), name);
    } else if (n === 1) text = t.oneFlat;
    else {
      const list = FLATS.slice(0, n).map((f) => spelledName(`${f}b`, lang)).join(' ');
      text = t.flats(`${t.count(n, false)} (${list})`, name);
    }
    return minor ? `${text} ${t.relative(name, spelledName(k.minor, lang))}` : text;
  };

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title(minor)} score={score} />
      <p className={styles.prompt}>{t.instruction(minor)}</p>

      {question && <Staff clef={question.clef} keySig={question.key.major} notes="r:4" lang={lang} width={260} />}

      <div className={styles.answers}>
        {pool.map((k) => (
          <button
            key={k.major}
            type="button"
            className={
              solved && k.major === question?.key.major ? styles.rightAnswer : wrong.includes(k.major) ? styles.wrongAnswer : undefined
            }
            onClick={() => answer(k.major)}
          >
            {t.keyName(spelledName(tonicOf(k), lang), minor)}
          </button>
        ))}
      </div>

      <p className={styles.feedback} aria-live="polite">
        {solved && question && (
          <span className={styles.ok}>
            {c.correct} {explain(question.key)}
          </span>
        )}
        {!solved && wrong.length > 0 && (
          <span className={styles.bad}>
            {t.wrong(t.keyName(spelledName(tonicOf(KEYS.find((k) => k.major === wrong.at(-1))!), lang), minor))}
          </span>
        )}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={() => next(question)}>
          {solved ? c.next : c.skip}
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
