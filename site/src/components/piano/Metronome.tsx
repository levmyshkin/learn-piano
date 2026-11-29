// A metronome with accented first beat and a visual beat indicator.
//   <Metronome client:visible lang="en" bpm={60} beats={4} />
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import { startClock, type Clock } from './sound';
import { messages } from './i18n';
import styles from './Metronome.module.css';

interface Props {
  lang?: Lang;
  bpm?: number;
  /** Beats per bar. */
  beats?: number;
}

export default function Metronome({ lang = 'en', bpm: initialBpm = 60, beats: initialBeats = 4 }: Props) {
  const t = pick(messages, lang).metronome;
  const [bpm, setBpm] = useState(initialBpm);
  const [beats, setBeats] = useState(initialBeats);
  const [beat, setBeat] = useState<number | null>(null);
  const clock = useRef<Clock | null>(null);
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;

  const stop = () => {
    clock.current?.stop();
    clock.current = null;
    setBeat(null);
  };

  const start = async () => {
    stop();
    clock.current = await startClock({ bpm: () => bpmRef.current, beatsPerBar: beats, onBeat: (b) => setBeat(b) });
  };

  // Restart when the number of beats changes while running.
  useEffect(() => {
    if (clock.current) void start();
  }, [beats]);

  useEffect(() => stop, []);

  const running = beat !== null || clock.current !== null;

  return (
    <div className={styles.metronome}>
      <button type="button" className={styles.play} onClick={running ? stop : start}>
        {running ? `■ ${t.stop}` : `▶ ${t.start}`}
      </button>
      <div className={styles.dots} aria-hidden="true">
        {Array.from({ length: beats }, (_, i) => (
          <span key={i} className={[styles.dot, i === 0 && styles.accent, i === beat && styles.on].filter(Boolean).join(' ')}>
            {i + 1}
          </span>
        ))}
      </div>
      <label className={styles.control}>
        {t.tempo}
        <input type="range" min={40} max={200} step={1} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} />
        <span className={styles.value}>{t.bpm(bpm)}</span>
      </label>
      <label className={styles.control}>
        {t.beats}
        <select value={beats} onChange={(e) => setBeats(Number(e.target.value))}>
          {[2, 3, 4, 6].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
