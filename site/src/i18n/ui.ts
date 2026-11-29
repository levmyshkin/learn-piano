// Site interface strings (header, footer, page chrome).
// English is the source of truth: `ru` must have the same shape (TypeScript checks it).
import { pick, type Lang } from './config';

const en = {
  site: {
    title: 'Learn Piano',
    tagline: 'A self-study piano course from zero to intermediate',
  },
  nav: {
    home: 'Home',
    lessons: 'Lessons',
    trainers: 'Trainers',
    language: 'Language',
  },
  home: {
    intro:
      'Step-by-step lessons, checklists and interactive trainers. About 30 minutes of practice a day.',
    courseMap: 'Course map',
    startLearning: 'Start learning',
    openTrainers: 'Open trainers',
    dailyWorkout: 'Daily 15-minute keyboard workout',
    eyebrow: '85 lessons · 16 trainers · MIDI support',
  },
  levels: [
    { name: 'Setup & Orientation', time: 'Week 1', goal: 'Instrument, posture, keyboard geography' },
    { name: 'First Steps', time: 'Months 1–3', goal: 'Read simple notes, keep a steady beat, play hands together' },
    { name: 'Late Beginner', time: 'Months 4–6', goal: 'Scales, primary chords, moving hand positions, first pedal' },
    { name: 'Early Intermediate', time: 'Months 7–12', goal: 'All major keys, minor keys, chord progressions, first classical pieces' },
    { name: 'Intermediate', time: 'Year 2', goal: 'Independence of hands, polyphony, sonatinas, expressive playing' },
  ],
  lessons: {
    title: 'Lessons',
    level: (n: number) => `Level ${n}`,
    comingSoon: 'Lessons for this level are coming soon.',
    previous: 'Previous',
    next: 'Next',
    backToLessons: 'All lessons',
    notTranslated: 'This lesson is not translated yet. Showing the English version.',
  },
  trainers: {
    title: 'Trainers',
    intro: 'Interactive exercises. Each trainer belongs to a course level.',
    open: 'Open',
    midiHint: 'Have a MIDI keyboard? Play the trainers with real keys.',
    midiGuide: 'How to connect it',
    workoutHint: 'All Level 0 trainers in one 15-minute routine, with a timer:',
  },
  footer: {
    text: 'Learn Piano — a free piano course',
    about: 'A free course from the first notes to intermediate level: lessons, sheet music you can listen to, and trainers that check what you play.',
    course: 'Course',
    allLessons: 'All lessons',
    midiGuide: 'Connect a MIDI keyboard',
    moreCourses: 'More courses',
    allCourses: 'All courses',
    learnDrupal: 'Learn Drupal',
    sourceCode: 'Source code on GitHub',
    author: 'Ivan Abramenko (levmyshkin)',
    license: 'Lessons: CC BY-SA 4.0 · Code: MIT',
    privacy: 'Privacy',
  },
  ads: {
    label: 'Advertisement',
    placeholder: (slot: string) => `Ad space “${slot}” — shown on the live site`,
  },
};

const ru: typeof en = {
  site: {
    title: 'Учимся играть на фортепиано',
    tagline: 'Курс самостоятельного обучения игре на фортепиано — с нуля до среднего уровня',
  },
  nav: {
    home: 'Главная',
    lessons: 'Уроки',
    trainers: 'Тренажёры',
    language: 'Язык',
  },
  home: {
    intro:
      'Пошаговые уроки, чек-листы и интерактивные тренажёры. Около 30 минут занятий в день.',
    courseMap: 'Карта курса',
    startLearning: 'Начать обучение',
    openTrainers: 'Открыть тренажёры',
    dailyWorkout: 'Ежедневная 15-минутная разминка',
    eyebrow: '85 уроков · 16 тренажёров · MIDI',
  },
  levels: [
    { name: 'Подготовка', time: 'Неделя 1', goal: 'Инструмент, посадка, ориентация на клавиатуре' },
    { name: 'Первые шаги', time: 'Месяцы 1–3', goal: 'Чтение простых нот, ровный ритм, игра двумя руками' },
    { name: 'Начальный уровень', time: 'Месяцы 4–6', goal: 'Гаммы, основные аккорды, смена позиций, первая педаль' },
    { name: 'Ниже среднего', time: 'Месяцы 7–12', goal: 'Все мажорные тональности, минор, гармонические последовательности, первые классические пьесы' },
    { name: 'Средний уровень', time: 'Год 2', goal: 'Независимость рук, полифония, сонатины, выразительная игра' },
  ],
  lessons: {
    title: 'Уроки',
    level: (n: number) => `Уровень ${n}`,
    comingSoon: 'Уроки этого уровня скоро появятся.',
    previous: 'Назад',
    next: 'Далее',
    backToLessons: 'Все уроки',
    notTranslated: 'Этот урок ещё не переведён. Показана английская версия.',
  },
  trainers: {
    title: 'Тренажёры',
    intro: 'Интерактивные упражнения. Каждый тренажёр относится к уровню курса.',
    open: 'Открыть',
    midiHint: 'Есть MIDI-клавиатура? Играйте в тренажёрах на настоящих клавишах.',
    midiGuide: 'Как подключить',
    workoutHint: 'Все тренажёры уровня 0 в одной 15-минутной разминке с таймером:',
  },
  footer: {
    text: 'Учимся играть на фортепиано — бесплатный курс',
    about: 'Бесплатный курс от первых нот до среднего уровня: уроки, ноты, которые можно послушать, и тренажёры, проверяющие вашу игру.',
    course: 'Курс',
    allLessons: 'Все уроки',
    midiGuide: 'Подключить MIDI-клавиатуру',
    moreCourses: 'Другие курсы',
    allCourses: 'Все курсы',
    learnDrupal: 'Учим Drupal',
    sourceCode: 'Исходный код на GitHub',
    author: 'Иван Абраменко (levmyshkin)',
    license: 'Уроки: CC BY-SA 4.0 · Код: MIT',
    privacy: 'Конфиденциальность',
  },
  ads: {
    label: 'Реклама',
    placeholder: (slot: string) => `Место для рекламы «${slot}» — показывается на сайте`,
  },
};

export const ui = { en, ru };

export function useTranslations(lang: Lang) {
  return pick(ui, lang);
}
