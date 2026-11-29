// Play a scale (major, minor, arpeggio, chromatic; 1 to 4 octaves) up and down: checks every note and shows the finger.
import { useEffect, useMemo, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from '@/components/piano/Keyboard';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { playNotes, unlockSound } from '@/components/piano/sound';
import { noteName, octaveOf, spelledNoteName, type Midi } from '@/components/piano/notes';
import Staff from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import { buildScale, keysOf, scaleTitle, type Hand, type Octaves, type ScaleKind } from './scales';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    right: 'right hand',
    left: 'left hand',
    octaves: (n: number) => (n === 1 ? '1 octave' : `${n} octaves`),
    instruction: 'Play up and back down. The yellow key is the next note; use the finger shown.',
    next: (note: string, finger: number) => `Next: ${note} — finger ${finger}`,
    done: 'Complete! Again, a little faster?',
    wrong: (played: string, expected: string) => `That was ${played} — the scale needs ${expected}.`,
    listen: 'Listen',
    hints: 'Show the next key',
    restart: 'Start over',
    key: 'Key',
    kind: 'Scale',
    hand: 'Hand',
    octavesLabel: 'Octaves',
    kinds: { major: 'Major', natural: 'Natural minor', harmonic: 'Harmonic minor', melodic: 'Melodic minor', arpeggio: 'Major arpeggio', 'arpeggio-minor': 'Minor arpeggio', chromatic: 'Chromatic' },
  },
  ru: {
    right: 'правая рука',
    left: 'левая рука',
    octaves: (n: number) => (n === 1 ? '1 октава' : `${n} октавы`),
    instruction: 'Сыграйте вверх и обратно вниз. Жёлтая клавиша — следующая нота; играйте указанным пальцем.',
    next: (note: string, finger: number) => `Дальше: ${note} — палец ${finger}`,
    done: 'Готово! Ещё раз, чуть быстрее?',
    wrong: (played: string, expected: string) => `Это ${played} — нужна ${expected}.`,
    listen: 'Послушать',
    hints: 'Показывать следующую клавишу',
    restart: 'Сначала',
    key: 'Тональность',
    kind: 'Гамма',
    hand: 'Рука',
    octavesLabel: 'Октавы',
    kinds: { major: 'Мажор', natural: 'Натуральный минор', harmonic: 'Гармонический минор', melodic: 'Мелодический минор', arpeggio: 'Мажорное арпеджио', 'arpeggio-minor': 'Минорное арпеджио', chromatic: 'Хроматическая' },
  },
};

interface Props {
  lang?: Lang;
  /** Tonic: "C", "G", "F#", "Bb", "Db"… */
  scale?: string;
  kind?: ScaleKind;
  hand?: Hand;
  octaves?: Octaves;
  /** Show menus to choose the key, scale type, hand and octaves. */
  picker?: boolean;
}

export default function ScaleTrainer(props: Props) {
  const { lang = 'en', picker = false } = props;
  const [choice, setChoice] = useState({
    scale: props.scale ?? 'C',
    kind: props.kind ?? ('major' as ScaleKind),
    hand: props.hand ?? ('right' as Hand),
    octaves: props.octaves ?? (1 as Octaves),
  });
  const { scale, kind, hand, octaves } = choice;
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const { notes: sequence, spelled, fingers, keySig } = useMemo(() => buildScale(scale, kind, hand, octaves), [scale, kind, hand, octaves]);
  const flatKey = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'].includes(keySig ?? '');

  const [pos, setPos] = useState(0);
  const [wrong, setWrong] = useState<{ played: Midi } | null>(null);
  const [missed, setMissed] = useState(false);
  const [hints, setHints] = useState(true);
  const [listening, setListening] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const restart = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPos(0);
    setWrong(null);
    setMissed(false);
    setListening(null);
  };

  useEffect(restart, [scale, kind, hand, octaves]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const done = pos >= sequence.length;

  const playKey = (midi: Midi) => {
    if (done) return;
    if (midi === sequence[pos]) {
      setWrong(null);
      const nextPos = pos + 1;
      setPos(nextPos);
      if (nextPos === sequence.length) {
        if (!missed) hit();
        else miss();
      }
    } else {
      setWrong({ played: midi });
      setMissed(true);
    }
  };

  const listen = () => {
    restart();
    void unlockSound().then(() => {
      sequence.forEach((midi, i) =>
        timers.current.push(
          setTimeout(() => {
            setListening(i);
            playNotes([midi], 0.4);
            if (i === sequence.length - 1) timers.current.push(setTimeout(() => setListening(null), 500));
          }, i * 300),
        ),
      );
    });
  };

  const midi = useMidiInput(({ note }) => playKey(note));

  // Names as spelled in the scale (E♯, B♭…), localized.
  const spelledName = (i: number) => {
    const m = /^([A-G])(#|##|b|bb)?/.exec(spelled[i]);
    return m ? spelledNoteName(m[0], lang) : noteName(sequence[i], lang);
  };
  const playedName = (midi: Midi) => noteName(midi, lang, { accidental: flatKey ? 'flat' : 'sharp' });

  const keyStates: Partial<Record<Midi, KeyState>> = {};
  midi.held.forEach((note) => (keyStates[note] = 'active'));
  if (listening !== null) keyStates[sequence[listening]] = 'active';
  else if (!done && hints) keyStates[sequence[pos]] = 'target';
  if (pos > 0 && !wrong) keyStates[sequence[pos - 1]] = 'correct';
  if (wrong) keyStates[wrong.played] = 'wrong';

  const low = Math.min(...sequence);
  const high = Math.max(...sequence);
  const tonicName = spelledNoteName(scale, lang);
  const highlight = listening ?? (done ? null : pos);

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader
        lang={lang}
        title={`${scaleTitle(tonicName, kind, lang)} — ${hand === 'right' ? t.right : t.left}, ${t.octaves(octaves)}`}
        score={score}
      />
      <p className="muted">{t.instruction}</p>

      {picker && (
        <div className={styles.controls}>
          <label>
            {t.kind}{' '}
            <select
              value={kind}
              onChange={(e) => {
                const next = e.target.value as ScaleKind;
                const keys = keysOf(next);
                setChoice((c) => ({ ...c, kind: next, scale: keys.includes(c.scale) ? c.scale : keys[0] }));
              }}
            >
              {(Object.keys(t.kinds) as ScaleKind[]).map((k) => (
                <option key={k} value={k}>
                  {t.kinds[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.key}{' '}
            <select value={scale} onChange={(e) => setChoice((c) => ({ ...c, scale: e.target.value }))}>
              {keysOf(kind).map((k) => (
                <option key={k} value={k}>
                  {spelledNoteName(k, lang)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.hand}{' '}
            <select value={hand} onChange={(e) => setChoice((c) => ({ ...c, hand: e.target.value as Hand }))}>
              <option value="right">{t.right}</option>
              <option value="left">{t.left}</option>
            </select>
          </label>
          <label>
            {t.octavesLabel}{' '}
            <select value={octaves} onChange={(e) => setChoice((c) => ({ ...c, octaves: Number(e.target.value) as Octaves }))}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Three or four octaves: a grand staff (split at Middle C), wrapped into lines of 4/4 bars. */}
      <Staff
        clef={octaves >= 3 ? 'grand' : hand === 'right' ? 'treble' : 'bass'}
        time={octaves >= 3 ? '4/4' : undefined}
        keySig={keySig}
        notes={spelled.map((s) => `${s}:0.5`).join(' ')}
        lang={lang}
        highlight={highlight}
        width={octaves >= 2 ? 820 : 540}
      />

      <p className={styles.prompt}>
        {done ? (
          <span className={styles.ok}>{t.done}</span>
        ) : (
          <span className={styles.target}>{t.next(spelledName(pos), fingers[pos])}</span>
        )}
      </p>

      <Keyboard
        from={`C${octaveOf(low)}`}
        to={`B${octaveOf(high)}`}
        lang={lang}
        showLabels={octaves === 1}
        keyStates={keyStates}
        onKeyPress={playKey}
      />

      <p className={styles.feedback} aria-live="polite">
        {wrong && <span className={styles.bad}>{t.wrong(playedName(wrong.played), spelledName(pos))}</span>}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={listen}>
          🔊 {t.listen}
        </button>
        <button type="button" onClick={restart}>
          {t.restart}
        </button>
        <label>
          <input type="checkbox" checked={hints} onChange={(e) => setHints(e.target.checked)} /> {t.hints}
        </label>
        <button
          type="button"
          onClick={() => {
            reset();
            restart();
          }}
        >
          {c.reset}
        </button>
      </div>

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
