// Transposing: see a short melody in C major, play it in another key. Every note is checked (any octave).
import { useEffect, useMemo, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { parseMelody } from '@/components/piano/melody';
import { playNotes, unlockSound } from '@/components/piano/sound';
import { noteName, octaveOf, pitchClass, spelledNoteName, type Midi } from '@/components/piano/notes';
import Staff from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import { transposeNotation } from '../scale/scales';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Transpose the melody',
    instruction: (key: string) => `This melody is in C major. Play it in ${key} major — on screen or on your MIDI keyboard, in any octave.`,
    original: 'In C major',
    result: (key: string) => `In ${key} major`,
    next: (n: number, total: number) => `Note ${n} of ${total}`,
    wrong: (played: string) => `${played} doesn't fit — think of the step from the previous note.`,
    hint: 'Hint: the yellow key.',
    done: 'Well done! Here it is written in the new key.',
    listen: 'Listen to the original',
    another: 'Another melody',
  },
  ru: {
    title: 'Транспонируйте мелодию',
    instruction: (key: string) => `Эта мелодия в До мажоре. Сыграйте её в тональности ${key} мажор — на экране или на MIDI-клавиатуре, в любой октаве.`,
    original: 'В До мажоре',
    result: (key: string) => `В ${key} мажоре`,
    next: (n: number, total: number) => `Нота ${n} из ${total}`,
    wrong: (played: string) => `${played} не подходит — подумайте, на сколько шагов мелодия идёт от предыдущей ноты.`,
    hint: 'Подсказка: жёлтая клавиша.',
    done: 'Отлично! Вот как это записывается в новой тональности.',
    listen: 'Послушать оригинал',
    another: 'Другая мелодия',
  },
};

interface Props {
  lang?: Lang;
  /** Melodies in C major (melody notation, e.g. "C4 D4 E4 C4 | E4 F4 G4:2"). */
  melodies: string[];
  /** Major keys to transpose to, e.g. ['G', 'F', 'D']. */
  keys: string[];
  time?: string;
}

export default function TransposeTrainer({ lang = 'en', melodies, keys, time = '4/4' }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();

  const [round, setRound] = useState(0);
  const [pos, setPos] = useState(0);
  const [wrong, setWrong] = useState<Midi | null>(null);
  const [misses, setMisses] = useState(0); // wrong notes at the current position
  const [missed, setMissed] = useState(false);

  // Rotate through melodies and keys (deterministic, so the server and browser render the same).
  const melody = melodies[round % melodies.length];
  const key = keys[Math.floor(round / melodies.length + round) % keys.length];
  const transposed = useMemo(() => transposeNotation(melody, 'C', key), [melody, key]);
  const targets = useMemo(() => {
    const events = parseMelody(transposed);
    return events.filter((e, i) => e.midis.length && !events[i - 1]?.tie).map((e) => e.midis[0]);
  }, [transposed]);
  const done = pos >= targets.length;

  const reset1 = () => {
    setPos(0);
    setWrong(null);
    setMisses(0);
    setMissed(false);
  };
  useEffect(reset1, [round]);

  const play = (midi: Midi) => {
    if (done) return;
    if (pitchClass(midi) === pitchClass(targets[pos])) {
      setWrong(null);
      setMisses(0);
      const next = pos + 1;
      setPos(next);
      if (next === targets.length) (missed ? miss : hit)();
    } else {
      setWrong(midi);
      setMisses((m) => m + 1);
      setMissed(true);
    }
  };

  const midi = useMidiInput(({ note }) => play(note));

  const listen = () => {
    void unlockSound().then(() => {
      const events = parseMelody(melody);
      let at = 0;
      events.forEach((e) => {
        if (e.midis.length) setTimeout(() => playNotes(e.midis, e.beats * 0.5), at * 500);
        at += e.beats;
      });
    });
  };

  const low = Math.min(...targets);
  const high = Math.max(...targets);
  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((n) => (keyStates[n] = 'active'));
  if (!done && misses >= 2) keyStates[targets[pos]] = 'target';
  if (wrong !== null) keyStates[wrong] = 'wrong';
  const keyName = spelledNoteName(key, lang);
  const accidental = key.includes('b') || key === 'F' ? 'flat' : 'sharp';

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className={styles.prompt}>{t.instruction(keyName)}</p>

      <Staff clef="treble" time={time} notes={melody} lang={lang} caption={t.original} />

      <p className={styles.prompt}>
        {done ? <span className={styles.ok}>{t.done}</span> : <span className={styles.target}>{t.next(pos + 1, targets.length)}</span>}
      </p>

      {done && <Staff clef="treble" time={time} notes={transposed} keySig={key} lang={lang} caption={t.result(keyName)} />}

      <Keyboard
        from={`C${octaveOf(low)}`}
        to={`B${Math.max(octaveOf(high), octaveOf(low) + 1)}`}
        lang={lang}
        keyStates={keyStates}
        onKeyPress={play}
      />

      <p className={styles.feedback} aria-live="polite">
        {wrong !== null && (
          <span className={styles.bad}>
            {t.wrong(noteName(wrong, lang, { accidental }))} {misses >= 2 && t.hint}
          </span>
        )}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={listen}>
          🔊 {t.listen}
        </button>
        <button type="button" onClick={() => setRound((r) => r + 1)}>
          {done ? c.next : t.another}
        </button>
        <button
          type="button"
          onClick={() => {
            reset();
            reset1();
          }}
        >
          {c.reset}
        </button>
      </div>

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
