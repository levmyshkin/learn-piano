// Step-by-step timer for the daily keyboard workout. Remembers finished days in this browser.
import { useEffect, useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import styles from '../Trainer.module.css';
import own from './DailyWorkout.module.css';

const messages = {
  en: {
    title: 'Daily keyboard workout',
    total: (min: number) => `${min} minutes`,
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    nextStep: 'Next step',
    restart: 'Start over',
    markDone: 'Mark today as done',
    doneToday: 'Done today! See you tomorrow.',
    streak: (n: number) => (n === 1 ? '1 day in a row' : `${n} days in a row`),
    noStreak: 'Do the workout today to start a streak.',
    week: 'Last 7 days',
    go: 'Go to exercise',
  },
  ru: {
    title: 'Ежедневная разминка на клавиатуре',
    total: (min: number) => `${min} минут`,
    start: 'Старт',
    pause: 'Пауза',
    resume: 'Продолжить',
    nextStep: 'Следующий шаг',
    restart: 'Сначала',
    markDone: 'Отметить сегодня',
    doneToday: 'Сегодня выполнено! До завтра.',
    streak: (n: number) => `Дней подряд: ${n}`,
    noStreak: 'Сделайте разминку сегодня, чтобы начать серию.',
    week: 'Последние 7 дней',
    go: 'К упражнению',
  },
};

export interface WorkoutStep {
  minutes: number;
  title: string;
  /** Link to the exercise section on the page, e.g. "#black-keys". */
  href?: string;
}

interface Props {
  lang?: Lang;
  steps: WorkoutStep[];
}

const STORAGE_KEY = 'learn-piano:workout-days';

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

function loadDays(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveDays(days: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(days.slice(-400)));
  } catch {}
}

/** Consecutive days ending today (or yesterday, if today is not done yet). */
function streakOf(days: string[]) {
  const set = new Set(days);
  const start = set.has(dayKey(new Date())) ? 0 : 1;
  let n = 0;
  while (set.has(dayKey(daysAgo(start + n)))) n++;
  return n;
}

const formatTime = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export default function DailyWorkout({ lang = 'en', steps }: Props) {
  const t = pick(messages, lang);
  const total = steps.reduce((sum, s) => sum + s.minutes, 0);

  const [days, setDays] = useState<string[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => setDays(loadDays()), []);

  const today = dayKey(new Date());
  const doneToday = days.includes(today);

  const markDone = () => {
    if (doneToday) return;
    const updated = [...days, today];
    setDays(updated);
    saveDays(updated);
  };

  const goTo = (index: number) => {
    if (index >= steps.length) {
      setCurrent(null);
      setRunning(false);
      markDone();
      return;
    }
    setCurrent(index);
    setLeft(steps[index].minutes * 60);
    setRunning(true);
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && left <= 0 && current !== null) goTo(current + 1);
  }, [left]);

  const streak = streakOf(days);

  return (
    <div className={styles.trainer}>
      <div className={styles.header}>
        <strong>{t.title}</strong>
        <span className={styles.stats}>{t.total(total)}</span>
      </div>

      <ol className={own.steps}>
        {steps.map((step, i) => (
          <li key={i} className={i === current ? own.current : current !== null && i < current ? own.done : undefined}>
            <span className={own.minutes}>{i === current ? formatTime(Math.max(0, left)) : `${step.minutes}′`}</span>
            <span className={own.title}>{step.title}</span>
            {step.href && (
              <a href={step.href} className={own.go} aria-label={`${t.go}: ${step.title}`}>
                ↓
              </a>
            )}
          </li>
        ))}
      </ol>

      <div className={styles.controls}>
        {current === null ? (
          <button type="button" onClick={() => goTo(0)}>
            ▶ {t.start}
          </button>
        ) : (
          <>
            <button type="button" onClick={() => setRunning((r) => !r)}>
              {running ? `⏸ ${t.pause}` : `▶ ${t.resume}`}
            </button>
            <button type="button" onClick={() => goTo(current + 1)}>
              ⏭ {t.nextStep}
            </button>
            <button type="button" onClick={() => goTo(0)}>
              {t.restart}
            </button>
          </>
        )}
        {!doneToday && current === null && (
          <button type="button" onClick={markDone}>
            ✓ {t.markDone}
          </button>
        )}
      </div>

      <div className={own.progress}>
        <span>{doneToday ? `🎉 ${t.doneToday}` : streak > 0 ? '' : t.noStreak}</span>
        {streak > 0 && <strong>🔥 {t.streak(streak)}</strong>}
        <span className={own.week} title={t.week} aria-label={t.week}>
          {Array.from({ length: 7 }, (_, i) => {
            const key = dayKey(daysAgo(6 - i));
            return <span key={key} className={days.includes(key) ? own.dayDone : own.day} title={key} />;
          })}
        </span>
      </div>
    </div>
  );
}
