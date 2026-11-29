// Shared parts for trainers: score keeping, common strings, header.
import { useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import styles from './Trainer.module.css';

const en = {
  correct: 'Correct!',
  score: (correct: number, total: number) => `Score: ${correct} / ${total}`,
  streak: (n: number) => `Streak: ${n}`,
  skip: 'Skip',
  reset: 'Reset',
  next: 'Next',
  showLabels: 'Show note names',
};

const ru: typeof en = {
  correct: 'Верно!',
  score: (correct: number, total: number) => `Счёт: ${correct} / ${total}`,
  streak: (n: number) => `Серия: ${n}`,
  skip: 'Пропустить',
  reset: 'Сначала',
  next: 'Дальше',
  showLabels: 'Показывать названия нот',
};

export const commonMessages = { en, ru };

export function useCommon(lang: Lang) {
  return pick(commonMessages, lang);
}

export function useScore() {
  const [score, setScore] = useState({ correct: 0, total: 0, streak: 0 });
  return {
    score,
    hit: () => setScore((s) => ({ correct: s.correct + 1, total: s.total + 1, streak: s.streak + 1 })),
    miss: () => setScore((s) => ({ ...s, total: s.total + 1, streak: 0 })),
    reset: () => setScore({ correct: 0, total: 0, streak: 0 }),
  };
}

export function TrainerHeader({ lang, title, score }: { lang: Lang; title: string; score?: ReturnType<typeof useScore>['score'] }) {
  const c = useCommon(lang);
  return (
    <div className={styles.header}>
      <strong>{title}</strong>
      {score && (
        <span className={styles.stats}>
          {c.score(score.correct, score.total)} · {c.streak(score.streak)}
        </span>
      )}
    </div>
  );
}

/** Random item of `items`, different from `previous` when possible. */
export function randomOther<T>(items: T[], previous: T | null | undefined, same = (a: T, b: T) => a === b): T {
  const options = previous == null ? items : items.filter((i) => !same(i, previous));
  const list = options.length ? options : items;
  return list[Math.floor(Math.random() * list.length)];
}
