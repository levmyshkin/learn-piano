// Piano sound for the whole site: a sampled grand piano (Salamander, via Tone.js).
// Browsers allow audio only after a click or key press, so sound starts "locked" and unlocks on the
// first user gesture. A simple synth plays while the piano samples are still loading.
import { useEffect, useSyncExternalStore } from 'react';
import type * as ToneLib from 'tone';
import type { Midi } from './notes';

export type SoundStatus = 'locked' | 'loading' | 'ready';

export interface SoundState {
  enabled: boolean;
  status: SoundStatus;
}

const STORAGE_KEY = 'learn-piano:sound-enabled';
const SAMPLE_BASE = 'https://tonejs.github.io/audio/salamander/';

// Salamander has a sample every 3 semitones (C, D#, F#, A); Tone.js fills the gaps by pitch-shifting.
const SAMPLE_URLS: Record<string, string> = { A0: 'A0.mp3', C8: 'C8.mp3' };
for (let octave = 1; octave <= 7; octave++) {
  for (const [note, file] of [['C', 'C'], ['D#', 'Ds'], ['F#', 'Fs'], ['A', 'A']]) {
    SAMPLE_URLS[`${note}${octave}`] = `${file}${octave}.mp3`;
  }
}

const SERVER_STATE: SoundState = { enabled: true, status: 'locked' };
let state = SERVER_STATE;
const listeners = new Set<() => void>();

let Tone: typeof ToneLib | null = null;
let sampler: ToneLib.Sampler | null = null;
let fallback: ToneLib.PolySynth | null = null;
let starting: Promise<void> | null = null;

let sustain = false;
const sustained = new Set<Midi>();

function setState(patch: Partial<SoundState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

/** Start audio. Must be called from a user gesture (click, key press). */
export function unlockSound(): Promise<void> {
  if (starting) return starting;
  starting = (async () => {
    Tone = await import('tone');
    await Tone.start();
    fallback = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0.2, release: 0.8 },
      volume: -10,
    }).toDestination();
    setState({ status: 'loading' });
    sampler = new Tone.Sampler({
      urls: SAMPLE_URLS,
      baseUrl: SAMPLE_BASE,
      release: 1,
      onload: () => setState({ status: 'ready' }),
    }).toDestination();
  })().catch((error) => {
    starting = null;
    console.warn('[sound] could not start audio', error);
  });
  return starting;
}

function instrument() {
  if (!Tone || !state.enabled) return null;
  return state.status === 'ready' ? sampler : fallback;
}

function noteName(midi: Midi) {
  return Tone!.Frequency(midi, 'midi').toNote();
}

/** Key pressed (MIDI keyboard). Velocity 1–127. */
export function noteOn(midi: Midi, velocity = 90) {
  const inst = instrument();
  if (!inst) return;
  sustained.delete(midi);
  inst.triggerAttack(noteName(midi), Tone!.now(), Math.max(0.05, velocity / 127));
}

/** Key released (MIDI keyboard). Held by the sustain pedal if it is down. */
export function noteOff(midi: Midi) {
  if (sustain) {
    sustained.add(midi);
    return;
  }
  instrument()?.triggerRelease(noteName(midi), Tone!.now());
}

/** Sustain pedal (MIDI CC 64). */
export function setSustain(down: boolean) {
  sustain = down;
  if (down) return;
  const inst = instrument();
  sustained.forEach((midi) => inst?.triggerRelease(noteName(midi), Tone!.now()));
  sustained.clear();
}

/** Short note for a click on the on-screen keyboard. Unlocks audio if needed. */
export function playClick(midi: Midi) {
  if (!state.enabled) return;
  void unlockSound().then(() => instrument()?.triggerAttackRelease(noteName(midi), 0.8, Tone!.now(), 0.7));
}

/** Play one or more notes together for `seconds` (used by players). Unlocks audio if needed. */
export function playNotes(midis: Midi[], seconds: number, velocity = 0.75) {
  if (!state.enabled || midis.length === 0) return;
  void unlockSound().then(() => {
    const inst = instrument();
    if (!inst) return;
    const now = Tone!.now();
    midis.forEach((midi) => inst.triggerAttackRelease(noteName(midi), seconds, now, velocity));
  });
}

export function setSoundEnabled(enabled: boolean) {
  setState({ enabled });
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {}
  if (enabled) void unlockSound();
  else {
    sampler?.releaseAll();
    fallback?.releaseAll();
  }
}

let initialized = false;

/** Read the saved preference and unlock audio on the first click or key press anywhere on the page. */
function init() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  try {
    if (localStorage.getItem(STORAGE_KEY) === '0') setState({ enabled: false });
  } catch {}
  const unlock = () => {
    if (state.enabled) void unlockSound();
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Sound state for UI (on/off, locked/loading/ready). */
export function useSound(): SoundState {
  useEffect(init, []);
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

// ---- Timing helpers for metronomes and rhythm trainers ----

let tick: ToneLib.Synth | null = null;

/** Current audio-clock time in seconds (0 before audio is unlocked). */
export function audioNow(): number {
  return Tone ? Tone.now() : 0;
}

/** Schedule a metronome click at audio time `time`. Accented clicks are higher. */
export function scheduleTick(time: number, accent = false) {
  if (!Tone || !state.enabled) return;
  tick ??= new Tone.Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.01 },
    volume: -14,
  }).toDestination();
  tick.triggerAttackRelease(accent ? 'E6' : 'A5', 0.03, time);
}

/** Schedule piano notes at audio time `time` (for rhythm playback). */
export function scheduleNotes(midis: Midi[], seconds: number, time: number, velocity = 0.75) {
  const inst = instrument();
  if (!inst) return;
  midis.forEach((midi) => inst.triggerAttackRelease(noteName(midi), seconds, time, velocity));
}

export interface Clock {
  stop(): void;
}

/**
 * Start a beat clock with accurate audio timing (look-ahead scheduling).
 * `onBeat` runs (on the main thread) when each beat sounds; `schedule` runs ahead of time with the audio time.
 */
export async function startClock(options: {
  bpm: number | (() => number);
  beatsPerBar: number;
  click?: boolean;
  /** Audio time to start at (default: now + 0.15 s). */
  startAt?: number;
  onBeat?: (beatInBar: number, index: number) => void;
  schedule?: (index: number, time: number) => void;
}): Promise<Clock> {
  await unlockSound();
  const bpm = () => (typeof options.bpm === 'function' ? options.bpm() : options.bpm);
  let next = options.startAt ?? audioNow() + 0.15;
  let index = 0;
  const timeouts = new Set<ReturnType<typeof setTimeout>>();

  const pump = () => {
    while (next < audioNow() + 0.12) {
      const beat = index % options.beatsPerBar;
      const i = index;
      if (options.click !== false) scheduleTick(next, beat === 0);
      options.schedule?.(i, next);
      const t = setTimeout(() => {
        timeouts.delete(t);
        options.onBeat?.(beat, i);
      }, Math.max(0, (next - audioNow()) * 1000));
      timeouts.add(t);
      next += 60 / bpm();
      index++;
    }
  };
  pump();
  const interval = setInterval(pump, 25);
  return {
    stop() {
      clearInterval(interval);
      timeouts.forEach(clearTimeout);
    },
  };
}
