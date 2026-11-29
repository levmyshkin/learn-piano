// List of trainers. Each one gets a page at /trainers/<id>/ and /ru/trainers/<id>/ (src/pages/[...lang]/trainers/[id].astro).
// To add a trainer: add it here and to COMPONENTS in TrainerHost.tsx.
import type { Lang } from '@/i18n/config';

export interface TrainerInfo {
  id: string;
  level: number;
  title: Record<Lang, string>;
  description: Record<Lang, string>;
  /** Variants shown on the trainer page, each with its own props. */
  instances: { label?: Record<Lang, string>; props?: Record<string, unknown> }[];
}

export const trainers: TrainerInfo[] = [
  {
    id: 'keyboard-geography',
    level: 0,
    title: { en: 'Find the key', ru: 'Найди клавишу' },
    description: {
      en: 'You see a note name — find the key. White keys, black keys, then exact keys like C4.',
      ru: 'Видите название ноты — найдите клавишу. Белые, чёрные, затем точные клавиши вроде До4.',
    },
    instances: [
      { label: { en: 'White keys', ru: 'Белые клавиши' } },
      { label: { en: 'Black keys: sharps and flats', ru: 'Чёрные клавиши: диезы и бемоли' }, props: { keySet: 'black' } },
      { label: { en: 'All keys', ru: 'Все клавиши' }, props: { keySet: 'all' } },
      { label: { en: 'Exact key with octave', ru: 'Точная клавиша с октавой' }, props: { withOctave: true, from: 'C2', to: 'B5' } },
      {
        label: { en: 'Exact key: 25-key keyboard (MiniLab 3)', ru: 'Точная клавиша: 25 клавиш (MiniLab 3)' },
        props: { withOctave: true, keySet: 'all', from: 'C3', to: 'C5' },
      },
      {
        label: { en: 'Exact key: 37-key keyboard (MiniLab 37)', ru: 'Точная клавиша: 37 клавиш (MiniLab 37)' },
        props: { withOctave: true, keySet: 'all', from: 'C3', to: 'C6' },
      },
    ],
  },
  {
    id: 'name-the-key',
    level: 0,
    title: { en: 'Name the key', ru: 'Назови клавишу' },
    description: {
      en: 'A key lights up — say its name. Answer with a button or play the same note on a MIDI keyboard.',
      ru: 'Загорается клавиша — назовите её. Отвечайте кнопкой или той же нотой на MIDI-клавиатуре.',
    },
    instances: [
      { label: { en: 'White keys', ru: 'Белые клавиши' } },
      { label: { en: 'Black keys too', ru: 'И чёрные клавиши' }, props: { includeBlackKeys: true } },
    ],
  },
  {
    id: 'finger-numbers',
    level: 0,
    title: { en: 'Finger numbers', ru: 'Номера пальцев' },
    description: {
      en: 'Learn finger numbers 1–5 for both hands: a quiz, and a call-out mode for moving real fingers.',
      ru: 'Номера пальцев 1–5 для обеих рук: викторина и режим команд для настоящих пальцев.',
    },
    instances: [{}],
  },
  {
    id: 'steps',
    level: 0,
    title: { en: 'Half steps and whole steps', ru: 'Полутоны и тоны' },
    description: {
      en: 'Tell half steps from whole steps, then play them up and down from any key.',
      ru: 'Отличайте полутоны от тонов, затем играйте их вверх и вниз от любой клавиши.',
    },
    instances: [{}],
  },
  {
    id: 'note-reading',
    level: 1,
    title: { en: 'Read the note', ru: 'Прочитай ноту' },
    description: {
      en: 'A note appears on the staff: name it, or play exactly that key on screen or on a MIDI keyboard.',
      ru: 'На нотном стане появляется нота: назовите её или сыграйте именно эту клавишу на экране или MIDI-клавиатуре.',
    },
    instances: [
      { label: { en: 'Landmark notes (grand staff)', ru: 'Ноты-ориентиры (две строки)' }, props: { clef: 'grand', notes: 'C2 C3 F3 C4 G4 C5 C6' } },
      { label: { en: 'Treble staff: C4 to C5', ru: 'Скрипичный ключ: До4–До5' }, props: { clef: 'treble', notes: 'C4 D4 E4 F4 G4 A4 B4 C5' } },
      { label: { en: 'Bass staff: C3 to C4', ru: 'Басовый ключ: До3–До4' }, props: { clef: 'bass', notes: 'C3 D3 E3 F3 G3 A3 B3 C4' } },
      {
        label: { en: 'Grand staff: G2 to G5', ru: 'Две строки: Соль2–Соль5' },
        props: { clef: 'grand', notes: 'G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5' },
      },
    ],
  },
  {
    id: 'steps-skips',
    level: 1,
    title: { en: 'Steps and skips', ru: 'Шаги и скачки' },
    description: {
      en: 'Read the distance between two notes: repeat, step, skip — later 4ths and 5ths.',
      ru: 'Определите расстояние между двумя нотами: повтор, шаг, через одну, позже кварты и квинты.',
    },
    instances: [
      { label: { en: 'Treble staff', ru: 'Скрипичный ключ' }, props: { clef: 'treble' } },
      { label: { en: 'Bass staff', ru: 'Басовый ключ' }, props: { clef: 'bass' } },
      { label: { en: 'Up to 5ths', ru: 'До квинты' }, props: { clef: 'treble', maxInterval: 5 } },
    ],
  },
  {
    id: 'rhythm-tap',
    level: 1,
    title: { en: 'Tap the rhythm', ru: 'Простучи ритм' },
    description: {
      en: 'Read a rhythm and tap it with the metronome — Space, the Tap button or a MIDI key.',
      ru: 'Прочитайте ритм и простучите его под метроном — пробелом, кнопкой или клавишей MIDI.',
    },
    instances: [
      {
        label: { en: 'Quarter, half and whole notes', ru: 'Четверти, половинные и целые' },
        props: { bpm: 70, patterns: ['C4:2 C4:2 | C4 C4 C4:2', 'C4 C4 C4 C4 | C4:4', 'C4:2 C4 C4 | C4:2 C4:2', 'C4:3 C4 | C4:4'] },
      },
      {
        label: { en: 'With rests', ru: 'С паузами' },
        props: { bpm: 70, patterns: ['C4 r C4 r | C4 C4 C4 r', 'C4:2 r:2 | C4 C4 C4:2', 'r C4 C4 C4 | C4:2 r:2', 'C4 C4 r:2 | C4:4'] },
      },
      {
        label: { en: '3/4 time', ru: 'Размер 3/4' },
        props: { bpm: 70, time: '3/4', patterns: ['C4 C4 C4 | C4:3', 'C4:2 C4 | C4:3', 'C4 C4:2 | C4:2 C4 | C4:3'] },
      },
    ],
  },
  {
    id: 'ear',
    level: 1,
    title: { en: 'Ear training', ru: 'Развитие слуха' },
    description: {
      en: 'Higher or lower, steps and skips by ear, and echo: play back a short melody.',
      ru: 'Выше или ниже, шаги и скачки на слух и эхо: повторите короткую мелодию.',
    },
    instances: [
      { label: { en: 'All modes', ru: 'Все режимы' } },
      { label: { en: 'Intervals up to the 5th', ru: 'Интервалы до квинты' }, props: { modes: ['interval'], maxInterval: 5 } },
      { label: { en: 'Echo: 4–5 notes', ru: 'Эхо: 4–5 нот' }, props: { modes: ['echo'], echoLength: 5 } },
      { label: { en: 'Chords and cadences', ru: 'Аккорды и каденции' }, props: { modes: ['chordQuality', 'cadence', 'interval'], maxInterval: 8 } },
      {
        label: { en: 'Level 3: all intervals, four triad types, bass lines', ru: 'Уровень 3: все интервалы, четыре вида трезвучий, бас' },
        props: { modes: ['interval', 'chordQuality', 'bass'], maxInterval: 8, triads: ['major', 'minor', 'dim', 'aug'] },
      },
    ],
  },
  {
    id: 'scale',
    level: 2,
    title: { en: 'Scales and arpeggios', ru: 'Гаммы и арпеджио' },
    description: {
      en: 'Play scales up and down with the right fingering — every note is checked. All 12 major keys, three kinds of minor, arpeggios and the chromatic scale; one or two octaves.',
      ru: 'Играйте гаммы вверх и вниз правильной аппликатурой — каждая нота проверяется. Все 12 мажорных тональностей, три вида минора, арпеджио и хроматическая гамма; одна или две октавы.',
    },
    instances: [
      { label: { en: 'Any scale: choose from the menus', ru: 'Любая гамма: выберите в меню' }, props: { picker: true } },
      { label: { en: 'C major — right hand', ru: 'До мажор — правая рука' }, props: { scale: 'C', hand: 'right' } },
      { label: { en: 'C major — left hand', ru: 'До мажор — левая рука' }, props: { scale: 'C', hand: 'left' } },
      { label: { en: 'G major — right hand', ru: 'Соль мажор — правая рука' }, props: { scale: 'G', hand: 'right' } },
      { label: { en: 'D major — right hand', ru: 'Ре мажор — правая рука' }, props: { scale: 'D', hand: 'right' } },
      { label: { en: 'F major — right hand', ru: 'Фа мажор — правая рука' }, props: { scale: 'F', hand: 'right' } },
    ],
  },
  {
    id: 'chords',
    level: 2,
    title: { en: 'Chords', ru: 'Аккорды' },
    description: {
      en: 'Play a named chord, name a chord you see and hear, or tell its inversion.',
      ru: 'Сыграйте названный аккорд, назовите аккорд, который видите и слышите, или определите обращение.',
    },
    instances: [
      { label: { en: 'Major and minor triads (white keys)', ru: 'Мажорные и минорные трезвучия (белые клавиши)' }, props: { chords: ['C', 'Dm', 'Em', 'F', 'G', 'Am'] } },
      { label: { en: 'Primary chords in C, G and F', ru: 'Главные аккорды в До, Соль и Фа' }, props: { chords: ['C', 'F', 'G', 'G7', 'D', 'D7', 'Bb', 'C7'] } },
      { label: { en: 'All major and minor triads', ru: 'Все мажорные и минорные трезвучия' }, props: { chords: ['C', 'Cm', 'D', 'Dm', 'E', 'Em', 'F', 'Fm', 'G', 'Gm', 'A', 'Am', 'Bb', 'Eb'] } },
    ],
  },
  {
    id: 'key-signatures',
    level: 3,
    title: { en: 'Key signatures', ru: 'Ключевые знаки' },
    description: {
      en: 'See a key signature, name the key — major or relative minor. After each answer: the rule that finds it.',
      ru: 'Видите ключевые знаки — назовите тональность, мажорную или параллельную минорную. После ответа — правило, как её найти.',
    },
    instances: [
      { label: { en: 'Up to 3 sharps and 3 flats', ru: 'До 3 диезов и 3 бемолей' }, props: { keys: ['C', 'G', 'D', 'A', 'F', 'Bb', 'Eb'] } },
      { label: { en: 'All major keys', ru: 'Все мажорные тональности' } },
      { label: { en: 'All minor keys', ru: 'Все минорные тональности' }, props: { minor: true } },
    ],
  },
  {
    id: 'evenness',
    level: 3,
    title: { en: 'How even is your playing?', ru: 'Насколько ровно вы играете?' },
    description: {
      en: 'Play steady notes with the metronome; see how early or late each note was and, with a MIDI keyboard, how loud.',
      ru: 'Играйте ровные ноты с метрономом и смотрите, насколько раньше или позже прозвучала каждая и — с MIDI-клавиатурой — насколько громко.',
    },
    instances: [
      { label: { en: 'Eighth notes at 60', ru: 'Восьмые на 60' } },
      { label: { en: 'Sixteenth notes at 60', ru: 'Шестнадцатые на 60' }, props: { perBeat: 4, count: 32 } },
    ],
  },
  {
    id: 'transpose',
    level: 3,
    title: { en: 'Transpose a melody', ru: 'Транспонирование мелодии' },
    description: {
      en: 'See a short melody in C major and play it in another key. Every note is checked; after two mistakes the key lights up.',
      ru: 'Видите короткую мелодию в До мажоре — сыграйте её в другой тональности. Каждая нота проверяется; после двух ошибок клавиша подсвечивается.',
    },
    instances: [
      {
        label: { en: 'Folk tunes in G, F and D', ru: 'Народные мелодии в Соль, Фа и Ре' },
        props: {
          melodies: ['C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2', 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2', 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2'],
          keys: ['G', 'F', 'D'],
        },
      },
      {
        label: { en: 'Any key', ru: 'Любая тональность' },
        props: {
          melodies: ['C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2', 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2', 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2'],
          keys: ['G', 'F', 'D', 'Bb', 'A', 'Eb', 'E', 'Ab'],
        },
      },
    ],
  },
  {
    id: 'rhythm-dictation',
    level: 3,
    title: { en: 'Rhythmic dictation', ru: 'Ритмический диктант' },
    description: {
      en: 'Hear a rhythm after a count-in bar and choose the notation that matches.',
      ru: 'Послушайте ритм после такта отсчёта и выберите подходящую запись.',
    },
    instances: [
      {
        label: { en: 'Quarters, eighths and dotted rhythms', ru: 'Четверти, восьмые и пунктир' },
        props: {
          patterns: [
            'C4 C4 C4:0.5 C4:0.5 C4 | C4:2 C4:2',
            'C4:0.5 C4:0.5 C4 C4 C4 | C4:2 C4:2',
            'C4 C4:0.5 C4:0.5 C4 C4 | C4:2 C4:2',
            'C4:1.5 C4:0.5 C4 C4 | C4:2 C4:2',
            'C4 C4:1.5 C4:0.5 C4 | C4:2 C4:2',
            'C4 C4 C4 C4:0.5 C4:0.5 | C4:2 C4:2',
          ],
        },
      },
      {
        label: { en: 'Sixteenths and triplets', ru: 'Шестнадцатые и триоли' },
        props: {
          patterns: [
            'C4:0.25 C4:0.25 C4:0.25 C4:0.25 C4 C4 C4 | C4:4',
            'C4 C4:0.25 C4:0.25 C4:0.25 C4:0.25 C4 C4 | C4:4',
            'C4:0.5 C4:0.25 C4:0.25 C4 C4 C4 | C4:4',
            'C4:0.25 C4:0.25 C4:0.5 C4 C4 C4 | C4:4',
            'C4:1/3 C4:1/3 C4:1/3 C4 C4 C4 | C4:4',
            'C4 C4:1/3 C4:1/3 C4:1/3 C4 C4 | C4:4',
          ],
          bpm: 70,
        },
      },
    ],
  },
  {
    id: 'sight-reading',
    level: 4,
    title: { en: 'Sight-reading', ru: 'Чтение с листа' },
    description: {
      en: 'A new short melody every time — play it straight through without stopping; wrong notes turn red. Accuracy and time at the end.',
      ru: 'Каждый раз новая короткая мелодия — сыграйте её подряд без остановок; неверные ноты становятся красными. В конце — точность и время.',
    },
    instances: [
      { label: { en: 'Right hand, steps only (C, G, F)', ru: 'Правая рука, только шаги (До, Соль, Фа)' }, props: { stepsOnly: true } },
      { label: { en: 'Right hand, steps and skips', ru: 'Правая рука, шаги и скачки' }, props: { keys: ['C', 'G', 'F', 'D', 'Bb'] } },
      { label: { en: 'Left hand, bass clef', ru: 'Левая рука, басовый ключ' }, props: { hand: 'left' } },
    ],
  },
  {
    id: 'metronome',
    level: 1,
    title: { en: 'Metronome', ru: 'Метроном' },
    description: {
      en: 'Clicks the beat for your practice, with an accent on beat 1.',
      ru: 'Отбивает доли для занятий, с акцентом на первой доле.',
    },
    instances: [{ props: { bpm: 60, beats: 4 } }],
  },
];

export function getTrainer(id: string): TrainerInfo {
  const trainer = trainers.find((t) => t.id === id);
  if (!trainer) throw new Error(`Unknown trainer: ${id}`);
  return trainer;
}
