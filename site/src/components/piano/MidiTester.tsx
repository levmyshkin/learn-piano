import { useState } from 'react';
import { pick, type Lang } from '@/i18n/config';
import Keyboard, { type KeyState } from './Keyboard';
import MidiStatus from './MidiStatus';
import { useMidiInput, type NoteOn } from './midi';
import { noteName } from './notes';
import { messages } from './i18n';
import styles from '../trainers/Trainer.module.css';

interface Props {
  lang?: Lang;
}

/** Shows which keys arrive from a MIDI keyboard. Used in the "connect a MIDI keyboard" guide. */
export default function MidiTester({ lang = 'en' }: Props) {
  const t = pick(messages, lang).tester;
  const [last, setLast] = useState<NoteOn | null>(null);
  const midi = useMidiInput(setLast);

  const keyStates: Partial<Record<number, KeyState>> = {};
  midi.held.forEach((note) => (keyStates[note] = 'active'));

  return (
    <div className={styles.trainer} ref={midi.rootRef} onPointerDown={midi.claim}>
      <p className={styles.prompt}>
        {last ? (
          <>
            {t.lastNote}: <span className={styles.target}>{noteName(last.note, lang, { octave: true })}</span>
            <span className={styles.stats}>
              {' '}
              · {t.midiNumber}: {last.note} · {t.velocity}: {last.velocity}
            </span>
          </>
        ) : (
          t.pressKey
        )}
      </p>
      <Keyboard from="C2" to="C7" lang={lang} keyStates={keyStates} />
      <MidiStatus lang={lang} midi={midi} />
    </div>
  );
}
