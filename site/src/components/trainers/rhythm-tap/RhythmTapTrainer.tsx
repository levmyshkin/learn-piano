// Read a rhythm and tap it with the metronome: Space, the Tap button or any MIDI key.
import { useEffect, useMemo, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import { useMidiInput } from '@/components/piano/midi';
import MidiStatus from '@/components/piano/MidiStatus';
import { parseMelody } from '@/components/piano/melody';
import { audioNow, scheduleNotes, startClock, type Clock } from '@/components/piano/sound';
import Staff from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';
import own from './RhythmTapTrainer.module.css';

const messages = {
  en: {
    title: 'Tap the rhythm',
    instruction: 'Read the rhythm. Press Listen to hear it, then Tap it: after one bar of count-in, tap each note with Space, the Tap button or any key on your MIDI keyboard.',
    listen: 'Listen',
    tapIt: 'Tap it',
    tap: 'Tap',
    countIn: 'Count-in…',
    go: 'Go!',
    perfect: 'Perfect rhythm!',
    result: (hits: number, total: number, extra: number) =>
      `${hits} of ${total} notes on time${extra ? `, ${extra} extra tap${extra > 1 ? 's' : ''}` : ''}. Try again or slow down.`,
    next: 'Next rhythm',
    tempo: 'Tempo',
  },
  ru: {
    title: 'Простучи ритм',
    instruction: 'Прочитайте ритм. «Послушать» — чтобы услышать его, затем «Простучать»: после такта отсчёта отстучите каждую ноту пробелом, кнопкой или любой клавишей MIDI-клавиатуры.',
    listen: 'Послушать',
    tapIt: 'Простучать',
    tap: 'Тук',
    countIn: 'Отсчёт…',
    go: 'Начали!',
    perfect: 'Идеальный ритм!',
    result: (hits: number, total: number, extra: number) =>
      `Вовремя: ${hits} из ${total}${extra ? `, лишних ударов: ${extra}` : ''}. Попробуйте ещё раз или медленнее.`,
    next: 'Следующий ритм',
    tempo: 'Темп',
  },
};

interface Props {
  lang?: Lang;
  /** Rhythms in melody notation; pitches are ignored, e.g. "C4 C4 C4:2 | C4:4". */
  patterns: string[];
  time?: string;
  bpm?: number;
}

type Phase = 'idle' | 'listen' | 'countin' | 'tap';

export default function RhythmTapTrainer({ lang = 'en', patterns, time = '4/4', bpm: initialBpm = 70 }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const beatsPerBar = Number(time.split('/')[0]);

  const [index, setIndex] = useState(0);
  const [bpm, setBpm] = useState(initialBpm);
  const [phase, setPhase] = useState<Phase>('idle');
  const [beatLabel, setBeatLabel] = useState('');
  const [current, setCurrent] = useState<number | null>(null);
  const [states, setStates] = useState<Record<number, 'correct' | 'wrong'>>({});
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const pattern = patterns[index % patterns.length];
  const events = useMemo(() => parseMelody(pattern), [pattern]);
  const onsets = useMemo(() => {
    let beat = 0;
    return events.map((e) => {
      const at = beat;
      beat += e.beats;
      return at;
    });
  }, [events]);
  const totalBeats = events.reduce((sum, e) => sum + e.beats, 0);

  const clock = useRef<Clock | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const taps = useRef<number[]>([]);
  const patternStart = useRef(0);
  const phaseRef = useRef<Phase>('idle');
  phaseRef.current = phase;

  const stopAll = () => {
    clock.current?.stop();
    clock.current = null;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setCurrent(null);
    setBeatLabel('');
  };

  useEffect(() => stopAll, []);

  /** Highlight each event when it sounds, starting at audio time `start`. */
  const followEvents = (start: number, spb: number) => {
    events.forEach((_, i) => {
      const delay = (start + onsets[i] * spb - audioNow()) * 1000;
      timers.current.push(setTimeout(() => setCurrent(i), Math.max(0, delay)));
    });
  };

  const run = async (mode: 'listen' | 'tap') => {
    stopAll();
    setStates({});
    setMessage(null);
    taps.current = [];
    // The clock clicks the counted unit: quarters in x/4, eighths in x/8 (6/8 = six clicks per bar).
    const unit = 4 / Number(time.split('/')[1]); // quarter notes per click
    const spb = 60 / bpm / unit; // seconds per quarter note (the notation's beat)
    const countIn = mode === 'tap' ? beatsPerBar : 0;
    const totalTicks = countIn + Math.ceil(totalBeats / unit - 1e-6);
    setPhase(mode === 'tap' ? 'countin' : 'listen');

    clock.current = await startClock({
      bpm,
      beatsPerBar,
      schedule: (i, at) => {
        if (i === countIn) {
          patternStart.current = at;
          if (mode === 'listen') {
            events.forEach((e, k) => {
              if (e.midis.length && !events[k - 1]?.tie) scheduleNotes([72], e.beats * spb * 0.8, at + onsets[k] * spb);
            });
          }
          followEvents(at, spb);
        }
      },
      onBeat: (beat, i) => {
        if (i < countIn) {
          setBeatLabel(String(beat + 1));
        } else if (i === countIn) {
          if (mode === 'tap') setPhase('tap');
          setBeatLabel(mode === 'tap' ? t.go : '');
        }
        if (i === totalTicks - 1) {
          timers.current.push(
            setTimeout(() => {
              stopAll();
              if (mode === 'tap') evaluate(spb);
              setPhase('idle');
            }, spb * unit * 1000 * 0.9),
          );
        }
      },
    });
  };

  const evaluate = (spb: number) => {
    const tolerance = Math.max(0.12, spb * 0.22);
    // Taps along with the count-in don't count.
    const tapTimes = taps.current.filter((tap) => tap >= patternStart.current - tolerance);
    const used = new Set<number>();
    const result: Record<number, 'correct' | 'wrong'> = {};
    let hits = 0;
    let expected = 0;
    events.forEach((e, i) => {
      // Rests and notes tied from the previous note are not tapped.
      if (!e.midis.length || events[i - 1]?.tie) return;
      expected++;
      const at = patternStart.current + onsets[i] * spb;
      let best = -1;
      tapTimes.forEach((tap, k) => {
        if (used.has(k) || Math.abs(tap - at) > tolerance) return;
        if (best === -1 || Math.abs(tap - at) < Math.abs(tapTimes[best] - at)) best = k;
      });
      if (best >= 0) {
        used.add(best);
        hits++;
        result[i] = 'correct';
      } else {
        result[i] = 'wrong';
      }
    });
    const extra = tapTimes.length - used.size;
    setStates(result);
    const ok = hits === expected && extra === 0;
    if (ok) hit();
    else miss();
    setMessage({ ok, text: ok ? t.perfect : t.result(hits, expected, extra) });
  };

  const tap = () => {
    if (phaseRef.current !== 'tap' && phaseRef.current !== 'countin') return;
    taps.current.push(audioNow());
  };

  // Space taps while the trainer is counting in or running.
  useEffect(() => {
    if (phase !== 'tap' && phase !== 'countin') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      tap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const midi = useMidiInput(() => tap());

  const busy = phase !== 'idle';
  const shownStates: Record<number, 'correct' | 'wrong' | 'current'> = { ...states };
  if (current !== null && busy) shownStates[current] = 'current';

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className="muted">{t.instruction}</p>

      <Staff clef="percussion" time={time} notes={pattern} lang={lang} states={shownStates} />

      <div className={own.stage}>
        <div className={own.beat} aria-live="polite">
          {phase === 'countin' ? beatLabel || t.countIn : beatLabel}
        </div>
        <button type="button" className={own.tap} onPointerDown={tap} disabled={phase !== 'tap' && phase !== 'countin'}>
          {t.tap}
        </button>
      </div>

      <p className={styles.feedback} aria-live="polite">
        {message && <span className={message.ok ? styles.ok : styles.bad}>{message.text}</span>}
      </p>

      <div className={styles.controls}>
        <button type="button" disabled={busy} onClick={() => run('listen')}>
          🔊 {t.listen}
        </button>
        <button type="button" disabled={busy} onClick={() => run('tap')}>
          👏 {t.tapIt}
        </button>
        {busy && (
          <button
            type="button"
            onClick={() => {
              stopAll();
              setPhase('idle');
            }}
          >
            ■
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setIndex((i) => i + 1);
            setStates({});
            setMessage(null);
          }}
        >
          {t.next} ({(index % patterns.length) + 1}/{patterns.length})
        </button>
        <label>
          {t.tempo}{' '}
          <input type="range" min={40} max={220} step={5} value={bpm} disabled={busy} onChange={(e) => setBpm(Number(e.target.value))} /> {bpm}
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            reset();
            setStates({});
            setMessage(null);
          }}
        >
          {c.reset}
        </button>
      </div>

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
