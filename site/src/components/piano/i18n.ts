// Strings for shared piano components (MIDI status, MIDI tester).
const en = {
  midi: {
    connect: 'Connect MIDI keyboard',
    connecting: 'Connecting…',
    connected: (devices: string) => `MIDI keyboard: ${devices}`,
    noDevices: 'MIDI is on, but no keyboard was found. Plug it in with a USB cable.',
    unsupported: 'This browser does not support MIDI. Use Chrome or Edge on a computer.',
    denied: 'MIDI access is blocked. Allow MIDI devices in the site settings (the icon left of the address bar) and reload the page.',
    inactive: 'The MIDI keyboard is sending to another trainer on this page.',
    useHere: 'Use it here',
    help: 'How to connect',
  },
  sound: {
    locked: 'Click to turn on sound',
    loading: 'Loading piano sound…',
    on: 'Sound on',
    off: 'Sound off',
  },
  metronome: {
    start: 'Start',
    stop: 'Stop',
    tempo: 'Tempo',
    bpm: (n: number) => `${n} BPM`,
    beats: 'Beats per bar',
  },
  player: {
    play: 'Play it',
    stop: 'Stop',
    tempo: 'Tempo',
    bpm: (n: number) => `${n} BPM`,
    loop: 'Repeat',
    rest: 'rest',
    rightHand: 'RH',
    leftHand: 'LH',
  },
  tester: {
    pressKey: 'Press any key on your MIDI keyboard.',
    lastNote: 'Last note',
    midiNumber: 'MIDI number',
    velocity: 'Velocity',
  },
};

const ru: typeof en = {
  midi: {
    connect: 'Подключить MIDI-клавиатуру',
    connecting: 'Подключение…',
    connected: (devices: string) => `MIDI-клавиатура: ${devices}`,
    noDevices: 'MIDI включён, но клавиатура не найдена. Подключите её USB-кабелем.',
    unsupported: 'Этот браузер не поддерживает MIDI. Используйте Chrome или Edge на компьютере.',
    denied: 'Доступ к MIDI заблокирован. Разрешите MIDI-устройства в настройках сайта (значок слева от адресной строки) и перезагрузите страницу.',
    inactive: 'MIDI-клавиатура сейчас управляет другим тренажёром на этой странице.',
    useHere: 'Использовать здесь',
    help: 'Как подключить',
  },
  sound: {
    locked: 'Нажмите, чтобы включить звук',
    loading: 'Загрузка звука фортепиано…',
    on: 'Звук включён',
    off: 'Звук выключен',
  },
  metronome: {
    start: 'Старт',
    stop: 'Стоп',
    tempo: 'Темп',
    bpm: (n: number) => `${n} уд/мин`,
    beats: 'Долей в такте',
  },
  player: {
    play: 'Сыграть',
    stop: 'Стоп',
    tempo: 'Темп',
    bpm: (n: number) => `${n} уд/мин`,
    loop: 'Повторять',
    rest: 'пауза',
    rightHand: 'Пр.',
    leftHand: 'Лев.',
  },
  tester: {
    pressKey: 'Нажмите любую клавишу на MIDI-клавиатуре.',
    lastNote: 'Последняя нота',
    midiNumber: 'MIDI-номер',
    velocity: 'Сила нажатия',
  },
};

export const messages = { en, ru };
