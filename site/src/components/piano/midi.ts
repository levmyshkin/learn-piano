// Web MIDI input shared by all trainers on a page.
// One MIDIAccess per page. Notes go to one "active" trainer at a time: the one the user clicked
// (while it is still on screen), otherwise the trainer that is most visible on screen.
import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import type { Midi } from './notes';
import { noteOff, noteOn, setSustain } from './sound';

/** Path (without language) of the lesson that explains how to connect a MIDI keyboard. */
export const MIDI_GUIDE_PATH = 'lessons/level-0/02-connect-midi-keyboard';

export type MidiStatus = 'off' | 'unsupported' | 'pending' | 'ready' | 'denied';

export interface MidiState {
  status: MidiStatus;
  /** Names of connected MIDI inputs, e.g. "Minilab3 MIDI". */
  devices: string[];
  /** Keys currently held down on the MIDI keyboard. */
  held: ReadonlySet<Midi>;
  /** Id of the consumer that receives notes. */
  activeId: string | null;
}

export interface NoteOn {
  note: Midi;
  velocity: number;
}

type Listener = (event: NoteOn) => void;

const STORAGE_KEY = 'learn-piano:midi-enabled';
const DRUM_CHANNEL = 9; // MIDI channel 10 (0-based 9): MiniLab pads, drum pads in general

const SERVER_STATE: MidiState = { status: 'off', devices: [], held: new Set(), activeId: null };

let state = SERVER_STATE;
let access: MIDIAccess | null = null;
let claimedId: string | null = null;
const stateListeners = new Set<() => void>();
interface Consumer {
  listener: React.RefObject<Listener>;
  el: HTMLElement | null;
}

const consumers = new Map<string, Consumer>();

function setState(patch: Partial<MidiState>) {
  state = { ...state, ...patch };
  stateListeners.forEach((listener) => listener());
}

/** Height (px) of the element that is inside the viewport. */
function visibleHeight(el: HTMLElement | null) {
  if (!el) return 0;
  const r = el.getBoundingClientRect();
  return Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
}

function updateActive() {
  let activeId: string | null = null;
  const claimed = claimedId ? consumers.get(claimedId) : undefined;
  if (claimed && visibleHeight(claimed.el) > 0) {
    activeId = claimedId;
  } else {
    let best = -1;
    for (const [id, consumer] of consumers) {
      const visible = visibleHeight(consumer.el);
      if (visible > best) {
        best = visible;
        activeId = id;
      }
    }
  }
  if (activeId !== state.activeId) setState({ activeId });
}

let scrollScheduled = false;
function onScroll() {
  if (scrollScheduled) return;
  scrollScheduled = true;
  requestAnimationFrame(() => {
    scrollScheduled = false;
    updateActive();
  });
}

let scrollListening = false;
function listenToScroll() {
  if (scrollListening || typeof window === 'undefined') return;
  scrollListening = true;
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
}

function setHeld(note: Midi, down: boolean) {
  const held = new Set(state.held);
  if (down) held.add(note);
  else held.delete(note);
  setState({ held });
}

function handleMessage(event: MIDIMessageEvent) {
  const data = event.data;
  if (!data || data.length < 3) return;
  const [status, note, velocity] = data;
  if ((status & 0x0f) === DRUM_CHANNEL) return;

  const command = status & 0xf0;
  if (command === 0xb0 && note === 64) {
    setSustain(velocity >= 64); // sustain pedal
  } else if (command === 0x90 && velocity > 0) {
    noteOn(note, velocity);
    setHeld(note, true);
    updateActive();
    if (state.activeId) consumers.get(state.activeId)?.listener.current({ note, velocity });
  } else if (command === 0x80 || command === 0x90) {
    noteOff(note);
    setHeld(note, false);
  }
}

// Extra ports of controllers (DAW control, Thru, Arturia Analog Lab) send control messages, not played notes.
const CONTROL_PORT = /\b(MCU|HUI|DAW|THRU|ALV)\b/i;

function attachInputs() {
  if (!access) return;
  const inputs: MIDIInput[] = [];
  access.inputs.forEach((input) => {
    input.onmidimessage = null;
    if (input.state === 'connected') inputs.push(input);
  });
  const playable = inputs.filter((input) => !CONTROL_PORT.test(input.name ?? ''));
  const used = playable.length ? playable : inputs;
  used.forEach((input) => (input.onmidimessage = handleMessage));
  setState({ devices: used.map((input) => input.name ?? 'MIDI'), held: new Set() });
}

function isSupported() {
  return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
}

/** Ask the browser for MIDI access. Call from a click: the browser may show a permission prompt. */
export async function connectMidi() {
  if (!isSupported()) return setState({ status: 'unsupported' });
  if (access || state.status === 'pending') return;

  setState({ status: 'pending' });
  try {
    access = await navigator.requestMIDIAccess();
    access.onstatechange = attachInputs;
    attachInputs();
    setState({ status: 'ready' });
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {}
  } catch {
    setState({ status: 'denied' });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }
}

/** Reconnect without a click if the user connected before (the browser remembers the permission). */
function autoConnect() {
  if (!isSupported()) return setState({ status: 'unsupported' });
  let enabled = false;
  try {
    enabled = localStorage.getItem(STORAGE_KEY) === '1';
  } catch {}
  if (enabled) void connectMidi();
}

function subscribe(listener: () => void) {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

/** MIDI connection state (status, devices, held keys). */
export function useMidiState(): MidiState {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

/**
 * Receive MIDI note-on events. Only the active consumer on the page gets them.
 * Call `claim()` (for example on pointer down inside the trainer) to make this one active.
 */
export function useMidiInput(onNoteOn: Listener) {
  const id = useId();
  const listener = useRef(onNoteOn);
  const midi = useMidiState();

  useEffect(() => {
    listener.current = onNoteOn;
  });

  useEffect(() => {
    consumers.set(id, { listener, el: consumers.get(id)?.el ?? null });
    listenToScroll();
    updateActive();
    if (state.status === 'off') autoConnect();
    return () => {
      consumers.delete(id);
      updateActive();
    };
  }, [id]);

  return {
    ...midi,
    isActive: midi.activeId === id,
    /** Attach to the trainer's root element, so the most visible trainer can receive notes. */
    rootRef: (el: HTMLElement | null) => {
      const consumer = consumers.get(id);
      if (consumer) consumer.el = el;
      else if (el) consumers.set(id, { listener, el });
    },
    claim: () => {
      claimedId = id;
      updateActive();
    },
  };
}

export type MidiInput = ReturnType<typeof useMidiInput>;
