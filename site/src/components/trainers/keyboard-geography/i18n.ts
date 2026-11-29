const en = {
  title: 'Find the key',
  instruction: 'Click any key with this name:',
  instructionExact: 'Click exactly this key (C keys show their octave number):',
  correct: 'Correct!',
  sameKey: (sharp: string, flat: string) => `${sharp} and ${flat} are the same key.`,
  wrong: (name: string) => `That was ${name}. Try again.`,
  score: (correct: number, total: number) => `Score: ${correct} / ${total}`,
  streak: (n: number) => `Streak: ${n}`,
  showLabels: 'Show note names',
  skip: 'Skip',
  reset: 'Reset',
};

const ru: typeof en = {
  title: 'Найди клавишу',
  instruction: 'Нажми любую клавишу с этим названием:',
  instructionExact: 'Нажми именно эту клавишу (на клавишах До подписан номер октавы):',
  correct: 'Верно!',
  sameKey: (sharp: string, flat: string) => `${sharp} и ${flat} — одна и та же клавиша.`,
  wrong: (name: string) => `Это ${name}. Попробуй ещё раз.`,
  score: (correct: number, total: number) => `Счёт: ${correct} / ${total}`,
  streak: (n: number) => `Серия: ${n}`,
  showLabels: 'Показывать названия нот',
  skip: 'Пропустить',
  reset: 'Сначала',
};

export const messages = { en, ru };
