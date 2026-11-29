// Rhythmic dictation: hear a rhythm (after a count-in bar) and choose which notation it was.
import { useEffect, useRef, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import { parseMelody } from '@/components/piano/melody';
import { audioNow, scheduleNotes, startClock, type Clock } from '@/components/piano/sound';
import Staff, { barBeats } from '@/components/notation/Staff';
import { TrainerHeader, useCommon, useScore } from '../common';
import styles from '../Trainer.module.css';

const messages = {
  en: {
    title: 'Rhythmic dictation',
    instruction: 'Press Listen: after one bar of clicks you hear a rhythm. Which one was it? Listen as often as you like.',
    listen: 'Listen',
    wrong: 'Not this one — listen again: where are the long notes, where the short ones?',
    option: (n: number) => `Rhythm ${'ABCD'[n]}`,
  },
  ru: {
    title: 'Ритмический диктант',
    instruction: 'Нажмите «Послушать»: после такта щелчков прозвучит ритм. Какой это был? Слушайте сколько угодно раз.',
    listen: 'Послушать',
    wrong: 'Не этот — послушайте ещё раз: где долгие ноты, а где короткие?',
    option: (n: number) => `Ритм ${'АБВГ'[n]}`,
  },
};

interface Props {
  lang?: Lang;
  /** Rhythms in melody notation (pitches ignored), all in the same time signature. */
  patterns: string[];
  time?: string;
  bpm?: number;
  /** How many choices to show (2–4). */
  choices?: number;
}

type Question = { answer: string; options: string[] };

function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function RhythmDictationTrainer({ lang = 'en', patterns, time = '4/4', bpm = 80, choices = 3 }: Props) {
  const t = pick(messages, lang);
  const c = useCommon(lang);
  const { score, hit, miss, reset } = useScore();
  const [q, setQ] = useState<Question | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [playing, setPlaying] = useState(false);
  const clock = useRef<Clock | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = () => {
    clock.current?.stop();
    clock.current = null;
    clearTimeout(timer.current);
    setPlaying(false);
  };

  const next = (previous: string | null) => {
    stop();
    const pool = patterns.filter((p) => p !== previous);
    const answer = pool[Math.floor(Math.random() * pool.length)];
    const others = shuffle(patterns.filter((p) => p !== answer)).slice(0, Math.min(choices, patterns.length) - 1);
    setQ({ answer, options: shuffle([answer, ...others]) });
    setWrong([]);
    setSolved(false);
  };

  // Random choices only in the browser, so server and client render the same first.
  useEffect(() => {
    next(null);
    return stop;
  }, [patterns.join('|')]);

  const listen = async () => {
    if (!q) return;
    stop();
    setPlaying(true);
    const beatsPerBar = Number(time.split('/')[0]);
    const unit = 4 / Number(time.split('/')[1]); // quarter notes per click
    const spb = 60 / bpm / unit; // seconds per quarter note
    const events = parseMelody(q.answer);
    clock.current = await startClock({
      bpm,
      beatsPerBar,
      schedule: (i, at) => {
        if (i !== beatsPerBar) return;
        let beat = 0;
        events.forEach((e, k) => {
          if (e.midis.length && !events[k - 1]?.tie) {
            let length = e.beats;
            for (let j = k; events[j]?.tie && events[j + 1]; j++) length += events[j + 1].beats;
            scheduleNotes([72], length * spb * 0.85, at + beat * spb);
          }
          beat += e.beats;
        });
        const total = events.reduce((sum, e) => sum + e.beats, 0);
        // Stop the clicks shortly after the last note ends (`at` is an audio time slightly in the future).
        timer.current = setTimeout(stop, (at - audioNow() + total * spb) * 1000 + 300);
      },
    });
  };

  const choose = (option: string) => {
    if (!q || solved || wrong.includes(option)) return;
    if (option === q.answer) {
      if (!wrong.length) hit();
      setSolved(true);
    } else {
      if (!wrong.length) miss();
      setWrong((w) => [...w, option]);
    }
  };

  return (
    <div className={styles.trainer}>
      <TrainerHeader lang={lang} title={t.title} score={score} />
      <p className="muted">{t.instruction}</p>

      <div className={styles.controls}>
        <button type="button" onClick={playing ? stop : listen}>
          {playing ? '■' : `🔊 ${t.listen}`}
        </button>
      </div>

      {q?.options.map((option, n) => {
        const state = solved && option === q.answer ? 'right' : wrong.includes(option) ? 'wrong' : undefined;
        return (
          <div
            key={option}
            role="button"
            tabIndex={0}
            onClick={() => choose(option)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && choose(option)}
            aria-label={t.option(n)}
            style={{
              display: 'block',
              width: '100%',
              margin: '8px 0',
              padding: '4px 8px',
              textAlign: 'left',
              borderRadius: 'var(--radius)',
              border: `2px solid ${state === 'right' ? 'var(--correct)' : state === 'wrong' ? 'var(--wrong)' : 'var(--border)'}`,
              cursor: 'pointer',
              opacity: state === 'wrong' ? 0.55 : 1,
            }}
          >
            <strong>{t.option(n)}</strong>
            <Staff clef="percussion" time={time} notes={option} lang={lang} width={Math.min(560, 160 + barBeats(time) * 70)} />
          </div>
        );
      })}

      <p className={styles.feedback} aria-live="polite">
        {solved && <span className={styles.ok}>{c.correct}</span>}
        {!solved && wrong.length > 0 && <span className={styles.bad}>{t.wrong}</span>}
      </p>

      <div className={styles.controls}>
        <button type="button" onClick={() => next(q?.answer ?? null)}>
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
    </div>
  );
}
