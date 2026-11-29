import { pick, type Lang } from '@/i18n/config';
import { localizePath } from '@/i18n/utils';
import { connectMidi, MIDI_GUIDE_PATH, type MidiInput } from './midi';
import { setSoundEnabled, unlockSound, useSound } from './sound';
import { messages } from './i18n';
import styles from './MidiStatus.module.css';

interface Props {
  lang: Lang;
  midi: MidiInput;
}

/** One-line MIDI status with a connect button. Rendered inside each trainer. */
export default function MidiStatus({ lang, midi }: Props) {
  const t = pick(messages, lang).midi;
  const ts = pick(messages, lang).sound;
  const sound = useSound();
  const help = (
    <a className={styles.help} href={localizePath(lang, MIDI_GUIDE_PATH)}>
      {t.help}
    </a>
  );

  let content: React.ReactNode;
  switch (midi.status) {
    case 'off':
      content = (
        <button type="button" onClick={() => void connectMidi()}>
          🎹 {t.connect}
        </button>
      );
      break;
    case 'pending':
      content = <span>{t.connecting}</span>;
      break;
    case 'unsupported':
      content = <span className={styles.warn}>{t.unsupported}</span>;
      break;
    case 'denied':
      content = <span className={styles.warn}>{t.denied}</span>;
      break;
    case 'ready':
      if (midi.devices.length === 0) {
        content = <span className={styles.warn}>{t.noDevices}</span>;
      } else if (!midi.isActive) {
        content = (
          <>
            <span className={styles.muted}>{t.inactive}</span>
            <button type="button" onClick={midi.claim}>
              {t.useHere}
            </button>
          </>
        );
      } else {
        content = (
          <span>
            <span className={styles.dot} aria-hidden="true" /> {t.connected(midi.devices.join(', '))}
          </span>
        );
      }
      break;
  }

  return (
    <div className={styles.status}>
      {content}
      <button
        type="button"
        className={styles.sound}
        aria-pressed={sound.enabled}
        onClick={() => {
          if (!sound.enabled) setSoundEnabled(true);
          else if (sound.status === 'locked') void unlockSound();
          else setSoundEnabled(false);
        }}
      >
        {!sound.enabled
          ? `🔇 ${ts.off}`
          : sound.status === 'locked'
            ? `🔈 ${ts.locked}`
            : sound.status === 'loading'
              ? `⏳ ${ts.loading}`
              : `🔊 ${ts.on}`}
      </button>
      {midi.status !== 'ready' || midi.devices.length === 0 ? help : null}
    </div>
  );
}
