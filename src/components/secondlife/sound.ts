import type { Cue } from './scene/lifeScene';

// Every sound of Second Life is made here from plain tones and hiss, so the game has no sound files to download.
// Nothing plays before the player has pressed something, and nothing plays while the sound is switched off.

const SOUND_KEY = 'ignite-second-life-sound';
/** The notes the fire climbs: one for each rating, each higher than the last. */
const NOTES = [196, 247, 294, 370, 494];

export const soundWanted = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };

export interface Sound {
  /** Call after a press: browsers only let sound start then. */
  wake: () => void;
  setOn: (on: boolean) => void;
  cue: (name: Cue, amount: number) => void;
  /** A soft tick for the last seconds of a round. */
  tick: () => void;
  /** The rating is shown: a little chord, brighter for a better rating. */
  rating: (level: number) => void;
  press: () => void;
  dispose: () => void;
}

export function createSound(): Sound {
  let on = soundWanted();
  let audio: AudioContext | null = null;
  let out: GainNode | null = null;
  let hiss: AudioBuffer | null = null;
  let crackle: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  const wake = () => {
    if (!on) return;
    if (!audio) {
      const Maker = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Maker) return;
      try { audio = new Maker(); } catch { return; }
      out = audio.createGain();
      out.gain.value = 0.55;
      out.connect(audio.destination);
      hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // The campfire, very quietly, for as long as the page is open: a low rumble with small pops.
      const bed = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
      const line = bed.getChannelData(0);
      let low = 0;
      for (let i = 0; i < line.length; i++) {
        low = low * 0.985 + (Math.random() * 2 - 1) * 0.015;
        line[i] = low * 2.2;
        if (Math.random() < 0.00035) for (let n = 0; n < 90 && i + n < line.length; n++) line[i + n] += (Math.random() * 2 - 1) * 0.5 * (1 - n / 90) ** 2;
      }
      const source = audio.createBufferSource();
      source.buffer = bed;
      source.loop = true;
      const gain = audio.createGain();
      gain.gain.value = 0.16;
      source.connect(gain).connect(out);
      source.start();
      crackle = { source, gain };
    }
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
  };

  /** A tone that slides from one pitch to another and dies away. */
  const tone = (from: number, to: number, seconds: number, loud: number, shape: OscillatorType = 'sine', wait = 0) => {
    if (!on || !audio || !out) return;
    const at = audio.currentTime + wait;
    const voice = audio.createOscillator();
    const gain = audio.createGain();
    voice.type = shape;
    voice.frequency.setValueAtTime(from, at);
    voice.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + Math.min(0.02, seconds / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    voice.connect(gain).connect(out);
    voice.start(at);
    voice.stop(at + seconds + 0.05);
  };
  /** Hiss through a filter that slides: a whoosh, a puff or a crackle. */
  const rush = (from: number, to: number, seconds: number, loud: number, kind: BiquadFilterType = 'bandpass', wait = 0) => {
    if (!on || !audio || !out || !hiss) return;
    const at = audio.currentTime + wait;
    const source = audio.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = kind;
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + seconds);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + seconds * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(out);
    source.start(at, Math.random());
    source.stop(at + seconds + 0.05);
  };

  const cues: Record<Cue, (amount: number) => void> = {
    grab: () => { tone(210, 120, 0.09, 0.25, 'triangle'); rush(900, 400, 0.08, 0.12); },
    whoosh: (amount) => rush(300 + amount * 500, 1400 + amount * 1800, 0.32 - amount * 0.1, 0.22 + amount * 0.16),
    knock: () => { tone(330, 150, 0.12, 0.5, 'triangle'); tone(660, 300, 0.06, 0.2, 'square'); rush(2200, 700, 0.07, 0.2); },
    thump: (amount) => { tone(120, 42, 0.22, 0.55 * amount); rush(400, 90, 0.16, 0.18 * amount, 'lowpass'); },
    jump: () => { tone(190, 560, 0.24, 0.22, 'triangle'); rush(500, 2400, 0.22, 0.1); },
    step: (amount) => tone(150, 70, 0.1, 0.3 * amount),
    impact: () => { tone(140, 48, 0.3, 0.6); rush(3200, 900, 0.5, 0.3, 'highpass'); for (let i = 0; i < 6; i++) rush(2500 + Math.random() * 3000, 1800, 0.04, 0.22, 'bandpass', 0.05 + Math.random() * 0.5); },
    stage: (level) => {
      const note = NOTES[Math.max(1, Math.min(5, Math.round(level))) - 1];
      rush(240 * level, 900 + 500 * level, 0.5, 0.2 + level * 0.03, 'bandpass');
      tone(note, note, 0.7, 0.2, 'triangle');
      tone(note * 2, note * 2, 0.5, 0.09, 'sine');
      tone(note / 2, note / 2.2, 0.5, 0.25, 'sine');
    },
    fizzle: () => { rush(5200, 500, 0.9, 0.22, 'highpass'); tone(220, 70, 0.7, 0.16, 'sawtooth'); },
    erupt: () => {
      tone(90, 30, 1.3, 0.75);
      rush(200, 5000, 1.2, 0.4, 'bandpass');
      [494, 622, 740, 988].forEach((note, i) => tone(note, note, 1.6, 0.13, 'triangle', 0.08 + i * 0.07));
      for (let i = 0; i < 12; i++) tone(1400 + Math.random() * 2400, 900, 0.16, 0.05, 'sine', 0.3 + Math.random() * 1.4);
    },
  };

  return {
    wake,
    setOn: (next) => {
      on = next;
      try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { /* Kept for this visit only. */ }
      if (next) wake();
      else if (audio?.state === 'running') void audio.suspend().catch(() => {});
    },
    cue: (name, amount) => cues[name]?.(amount),
    tick: () => tone(880, 820, 0.05, 0.12, 'square'),
    rating: (level) => {
      if (level < 1) { tone(196, 147, 0.5, 0.18, 'triangle'); return; }
      const root = NOTES[level - 1] * 2;
      [1, 1.26, 1.5, 2].slice(0, 2 + Math.min(2, level - 1)).forEach((step, i) => tone(root * step, root * step, 0.9, 0.12, 'triangle', i * 0.07));
    },
    press: () => tone(520, 660, 0.07, 0.1, 'triangle'),
    dispose: () => {
      try { crackle?.source.stop(); } catch { /* Already stopped. */ }
      void audio?.close().catch(() => {});
      audio = null;
    },
  };
}
