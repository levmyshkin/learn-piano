import type { Lang } from '@/i18n/config';
import { isBlack, noteName, noteRange, parseNote, pitchClass, type Midi } from './notes';
import { playClick } from './sound';
import styles from './Keyboard.module.css';

export type KeyState = 'target' | 'correct' | 'wrong' | 'active';

export interface KeyboardProps {
  /** Lowest key, e.g. "C3". Should be a white key. */
  from?: string;
  /** Highest key, e.g. "B4". Should be a white key. */
  to?: string;
  lang?: Lang;
  /** Show note names on the keys. */
  showLabels?: boolean;
  /** Always label C keys with their octave (C3, C4…), to help find exact keys. */
  octaveMarks?: boolean;
  /** Play a piano note when a key is clicked (default true). */
  sound?: boolean;
  /** Visual state per MIDI number. */
  keyStates?: Partial<Record<Midi, KeyState>>;
  onKeyPress?: (midi: Midi) => void;
}

const BLACK_KEY_WIDTH = 0.6; // relative to a white key

export default function Keyboard({
  from = 'C3',
  to = 'B4',
  lang = 'en',
  showLabels = false,
  octaveMarks = false,
  sound = true,
  keyStates = {},
  onKeyPress,
}: KeyboardProps) {
  const keys = noteRange(parseNote(from), parseNote(to));
  const whiteKeys = keys.filter((midi) => !isBlack(midi));
  const whiteWidth = 100 / whiteKeys.length;

  const renderKey = (midi: Midi, style?: React.CSSProperties) => {
    const black = isBlack(midi);
    const state = keyStates[midi];
    const label = noteName(midi, lang, { octave: true });
    return (
      <button
        key={midi}
        type="button"
        className={[styles.key, black ? styles.black : styles.white, state && styles[state]].filter(Boolean).join(' ')}
        style={style}
        aria-label={label}
        onClick={() => {
          if (sound) playClick(midi);
          onKeyPress?.(midi);
        }}
      >
        {octaveMarks && pitchClass(midi) === 0 ? (
          <span className={styles.label}>{noteName(midi, lang, { octave: true })}</span>
        ) : (
          showLabels &&
          (black ? (
            <span className={styles.label}>
              {noteName(midi, lang, { accidental: 'sharp' })}
              <br />
              {noteName(midi, lang, { accidental: 'flat' })}
            </span>
          ) : (
            <span className={styles.label}>{noteName(midi, lang)}</span>
          ))
        )}
      </button>
    );
  };

  return (
    <div className={styles.keyboard}>
      {whiteKeys.map((midi) => renderKey(midi, { width: `${whiteWidth}%` }))}
      {keys.filter(isBlack).map((midi) => {
        // A black key sits on the border after the white key just below it.
        const whiteIndex = whiteKeys.indexOf(midi - 1);
        const left = (whiteIndex + 1) * whiteWidth - (whiteWidth * BLACK_KEY_WIDTH) / 2;
        return renderKey(midi, { left: `${left}%`, width: `${whiteWidth * BLACK_KEY_WIDTH}%` });
      })}
    </div>
  );
}
