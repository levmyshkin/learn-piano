// Evenness check: play steady notes with the metronome; the trainer measures how early/late each note is and,
// with a MIDI keyboard, how loud (velocity) — then draws both so unevenness becomes visible.
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import MidiStatus from '@/components/piano/MidiStatus';
import { useMidiInput } from '@/components/piano/midi';
import { audioNow, startClock, type Clock } from '@/components/piano/sound';
import { TrainerHeader, useCommon } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'How even is your playing?',
    instruction:
      'Press Start, listen to one bar of count-in, then play the notes per beat chosen below — any keys, e.g. a five-finger pattern or a scale. Use a MIDI keyboard to also measure loudness; Space works for timing only.',
    perBeat: 'Notes per beat',
    perBeatNames: { 1: 'quarters', 2: 'eighths', 3: 'triplets', 4: 'sixteenths' } as Record<number, string>,
    notes: 'Notes',
    tempo: 'Tempo',
    start: 'Start',
    stop: 'Stop',
    countIn: 'Count-in…',
    play: 'Play!',
    timing: 'Timing: early (above the line) or late (below), in milliseconds',
    loudness: 'Loudness (MIDI velocity)',
    noVelocity: 'Play on a MIDI keyboard to see loudness too.',
    result: (avg: number, bias: number, missed: number) =>
      `Average timing error ${avg} ms${Math.abs(bias) >= 10 ? ` — you tend to play ${bias < 0 ? 'early (rushing)' : 'late (dragging)'}` : ''}${missed ? `; ${missed} note${missed > 1 ? 's' : ''} missing` : ''}.`,
    velocity: (spread: number) => `Loudness varies by ±${spread} (out of 127).`,
    verdict: { great: 'Very even — try a faster tempo.', good: 'Good. Repeat and aim for smaller dots.', work: 'Uneven — slow down and listen to the click.' },
  },
  ru: {
    title: 'Насколько ровно вы играете?',
    instruction:
      'Нажмите «Старт», послушайте такт отсчёта и играйте выбранное число нот на долю — любые клавиши, например пятипальцевую позицию или гамму. С MIDI-клавиатурой измеряется и громкость; пробел — только ритм.',
    perBeat: 'Нот на долю',
    perBeatNames: { 1: 'четверти', 2: 'восьмые', 3: 'триоли', 4: 'шестнадцатые' } as Record<number, string>,
    notes: 'Нот',
    tempo: 'Темп',
    start: 'Старт',
    stop: 'Стоп',
    countIn: 'Отсчёт…',
    play: 'Играйте!',
    timing: 'Ритм: раньше (выше линии) или позже (ниже), в миллисекундах',
    loudness: 'Громкость (сила нажатия MIDI)',
    noVelocity: 'Играйте на MIDI-клавиатуре, чтобы увидеть и громкость.',
    result: (avg: number, bias: number, missed: number) =>
      `Средняя ошибка ритма ${avg} мс${Math.abs(bias) >= 10 ? ` — вы склонны играть ${bias < 0 ? 'раньше (торопитесь)' : 'позже (затягиваете)'}` : ''}${missed ? `; пропущено нот: ${missed}` : ''}.`,
    velocity: (spread: number) => `Громкость колеблется на ±${spread} (из 127).`,
    verdict: { great: 'Очень ровно — попробуйте темп быстрее.', good: 'Хорошо. Повторите и добивайтесь меньшего разброса.', work: 'Неровно — замедлитесь и слушайте щелчки.' },
  },
};

interface Props {
  lang?: Lang;
  bpm?: number;
  /** Notes per beat: 1 quarters, 2 eighths, 3 triplets, 4 sixteenths. */
  perBeat?: 1 | 2 | 3 | 4;
  /** How many notes to measure. */
  count?: number;
}

type Hit = { at: number; velocity: number | null };
type Result = { offsets: (number | null)[]; velocities: (number | null)[] };

const BEATS_PER_BAR = 4;

export default function EvennessTrainer({ lang = 'en', bpm: initialBpm = 60, perBeat: initialPerBeat = 2, count: initialCount = 16 }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const [bpm, setBpm] = useState(initialBpm);
  const [perBeat, setPerBeat] = useState<number>(initialPerBeat);
  const [count, setCount] = useState(initialCount);
  const [phase, setPhase] = useState<'idle' | 'countin' | 'play'>('idle');
  const [result, setResult] = useState<Result | null>(null);

  const clock = useRef<Clock | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hits = useRef<Hit[]>([]);
  const start = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const stop = () => {
    clock.current?.stop();
    clock.current = null;
    clearTimeout(timer.current);
    setPhase('idle');
  };
  useEffect(() => stop, []);

  const record = (velocity: number | null) => {
    if (phaseRef.current === 'idle') return;
    hits.current.push({ at: audioNow(), velocity });
  };

  const analyse = () => {
    const step = 60 / bpm / perBeat;
    const tolerance = step / 2;
    const used = new Set<number>();
    const offsets: (number | null)[] = [];
    const velocities: (number | null)[] = [];
    for (let k = 0; k < count; k++) {
      const due = start.current + k * step;
      let best = -1;
      hits.current.forEach((h, i) => {
        if (used.has(i) || Math.abs(h.at - due) > tolerance) return;
        if (best === -1 || Math.abs(h.at - due) < Math.abs(hits.current[best].at - due)) best = i;
      });
      if (best >= 0) {
        used.add(best);
        offsets.push(Math.round((hits.current[best].at - due) * 1000));
        velocities.push(hits.current[best].velocity);
      } else {
        offsets.push(null);
        velocities.push(null);
      }
    }
    setResult({ offsets, velocities });
  };

  const begin = async () => {
    stop();
    hits.current = [];
    setResult(null);
    setPhase('countin');
    const spb = 60 / bpm;
    clock.current = await startClock({
      bpm,
      beatsPerBar: BEATS_PER_BAR,
      schedule: (i, at) => {
        if (i === BEATS_PER_BAR) start.current = at;
      },
      onBeat: (_, i) => {
        if (i === BEATS_PER_BAR) {
          setPhase('play');
          // Stop half a note after the last expected note, then analyse.
          const length = (count / perBeat) * spb + spb / perBeat / 2;
          timer.current = setTimeout(() => {
            stop();
            analyse();
          }, length * 1000);
        }
      },
    });
  };

  // Space taps (timing only).
  useEffect(() => {
    if (phase === 'idle') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      record(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const midi = useMidiInput(({ velocity }) => record(velocity));

  // Summary.
  const played = result ? (result.offsets.filter((o) => o !== null) as number[]) : [];
  const avg = played.length ? Math.round(played.reduce((s, o) => s + Math.abs(o), 0) / played.length) : 0;
  const bias = played.length ? Math.round(played.reduce((s, o) => s + o, 0) / played.length) : 0;
  const missed = result ? result.offsets.filter((o) => o === null).length : 0;
  const vels = result ? (result.velocities.filter((v) => v !== null) as number[]) : [];
  const velMean = vels.length ? vels.reduce((s, v) => s + v, 0) / vels.length : 0;
  const velSpread = vels.length ? Math.round(Math.sqrt(vels.reduce((s, v) => s + (v - velMean) ** 2, 0) / vels.length)) : 0;
  const verdict = !result ? null : avg <= 25 && missed === 0 && velSpread <= 8 ? 'great' : avg <= 50 && missed <= 1 ? 'good' : 'work';

  // Chart geometry.
  const W = 600;
  const pad = 30;
  const xOf = (k: number) => pad + (k + 0.5) * ((W - 2 * pad) / count);
  const timingH = 120;
  const range = 150; // ±ms shown
  const yOfOffset = (ms: number) => timingH / 2 + (Math.max(-range, Math.min(range, ms)) / range) * (timingH / 2 - 8);
  const velH = 90;

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <TrainerHeader lang={lang} title={t.title} />
      <p className="muted">{t.instruction}</p>

      <div className={styles.controls}>
        <label>
          {t.perBeat}{' '}
          <select value={perBeat} disabled={phase !== 'idle'} onChange={(e) => setPerBeat(Number(e.target.value))}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} — {t.perBeatNames[n]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.notes}{' '}
          <select value={count} disabled={phase !== 'idle'} onChange={(e) => setCount(Number(e.target.value))}>
            {[8, 16, 24, 32].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.tempo}{' '}
          <input type="range" min={40} max={160} step={4} value={bpm} disabled={phase !== 'idle'} onChange={(e) => setBpm(Number(e.target.value))} />{' '}
          {bpm}
        </label>
        <button type="button" onClick={phase === 'idle' ? begin : stop}>
          {phase === 'idle' ? `▶ ${t.start}` : `■ ${t.stop}`}
        </button>
      </div>

      <p className={styles.prompt} aria-live="polite">
        {phase === 'countin' && t.countIn}
        {phase === 'play' && <span className={styles.target}>{t.play}</span>}
      </p>

      {result && (
        <>
          <p className="muted">{t.timing}</p>
          <svg viewBox={`0 0 ${W} ${timingH}`} style={{ width: '100%', maxWidth: W, display: 'block' }} role="img" aria-label={t.timing}>
            <rect x="0" y="0" width={W} height={timingH} fill="var(--surface)" stroke="var(--border)" />
            <rect x={pad} y={yOfOffset(-25)} width={W - 2 * pad} height={yOfOffset(25) - yOfOffset(-25)} fill="var(--correct)" opacity="0.15" />
            <line x1={pad} x2={W - pad} y1={timingH / 2} y2={timingH / 2} stroke="var(--muted)" />
            {result.offsets.map((o, k) =>
              o === null ? (
                <text key={k} x={xOf(k)} y={timingH / 2 + 4} textAnchor="middle" fontSize="14" fill="var(--wrong)">
                  ×
                </text>
              ) : (
                <circle key={k} cx={xOf(k)} cy={yOfOffset(o)} r="5" fill={Math.abs(o) <= 25 ? 'var(--correct)' : Math.abs(o) <= 60 ? '#d9a400' : 'var(--wrong)'} />
              ),
            )}
            <text x="4" y="12" fontSize="10" fill="var(--muted)">−{range}</text>
            <text x="4" y={timingH - 4} fontSize="10" fill="var(--muted)">+{range}</text>
          </svg>

          {vels.length > 0 ? (
            <>
              <p className="muted">{t.loudness}</p>
              <svg viewBox={`0 0 ${W} ${velH}`} style={{ width: '100%', maxWidth: W, display: 'block' }} role="img" aria-label={t.loudness}>
                <rect x="0" y="0" width={W} height={velH} fill="var(--surface)" stroke="var(--border)" />
                {result.velocities.map((v, k) =>
                  v === null ? null : (
                    <rect key={k} x={xOf(k) - 6} y={velH - 4 - (v / 127) * (velH - 8)} width="12" height={(v / 127) * (velH - 8)} fill="var(--accent)" />
                  ),
                )}
                <line x1={pad} x2={W - pad} y1={velH - 4 - (velMean / 127) * (velH - 8)} y2={velH - 4 - (velMean / 127) * (velH - 8)} stroke="var(--muted)" strokeDasharray="4 3" />
              </svg>
            </>
          ) : (
            <p className="muted">{t.noVelocity}</p>
          )}

          <p className={styles.feedback}>
            <span className={verdict === 'work' ? styles.bad : styles.ok}>
              {t.result(avg, bias, missed)} {vels.length > 0 && t.velocity(velSpread)} {verdict && t.verdict[verdict]}
            </span>
          </p>
        </>
      )}

      {result && (
        <div className={styles.controls}>
          <button type="button" onClick={() => setResult(null)}>
            {c.reset}
          </button>
        </div>
      )}

      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
