// Renders a trainer by id. Lets one Astro page ([id].astro) host every trainer as a single island.
import type { ComponentType } from 'react';
import type { Lang } from '@/i18n/config';
import KeyboardGeographyTrainer from './keyboard-geography/KeyboardGeographyTrainer';
import NameTheKeyTrainer from './name-the-key/NameTheKeyTrainer';
import FingerNumbersTrainer from './finger-numbers/FingerNumbersTrainer';
import StepsTrainer from './steps/StepsTrainer';
import NoteReadingTrainer from './note-reading/NoteReadingTrainer';
import StepsSkipsTrainer from './steps-skips/StepsSkipsTrainer';
import RhythmTapTrainer from './rhythm-tap/RhythmTapTrainer';
import EarTrainer from './ear/EarTrainer';
import ScaleTrainer from './scale/ScaleTrainer';
import ChordTrainer from './chords/ChordTrainer';
import KeySignatureTrainer from './key-signatures/KeySignatureTrainer';
import EvennessTrainer from './evenness/EvennessTrainer';
import TransposeTrainer from './transpose/TransposeTrainer';
import RhythmDictationTrainer from './rhythm-dictation/RhythmDictationTrainer';
import SightReadingTrainer from './sight-reading/SightReadingTrainer';
import Metronome from '@/components/piano/Metronome';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const COMPONENTS: Record<string, ComponentType<any>> = {
  'keyboard-geography': KeyboardGeographyTrainer,
  'name-the-key': NameTheKeyTrainer,
  'finger-numbers': FingerNumbersTrainer,
  steps: StepsTrainer,
  'note-reading': NoteReadingTrainer,
  'steps-skips': StepsSkipsTrainer,
  'rhythm-tap': RhythmTapTrainer,
  ear: EarTrainer,
  scale: ScaleTrainer,
  chords: ChordTrainer,
  'key-signatures': KeySignatureTrainer,
  evenness: EvennessTrainer,
  transpose: TransposeTrainer,
  'rhythm-dictation': RhythmDictationTrainer,
  'sight-reading': SightReadingTrainer,
  metronome: Metronome,
};

interface Props {
  id: string;
  lang: Lang;
  props?: Record<string, unknown>;
}

export default function TrainerHost({ id, lang, props }: Props) {
  const Trainer = COMPONENTS[id];
  if (!Trainer) throw new Error(`Trainer "${id}" is not in TrainerHost COMPONENTS`);
  return <Trainer lang={lang} {...props} />;
}
