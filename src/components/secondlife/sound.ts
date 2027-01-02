import type { Cue } from './scene/lifeScene';

// The campfire of Second Life is a recording of a real fire: five minutes that go round and round (public/second life/Campfire.mp3).
// It is the game's only sound file. Everything else is made here: plain tones for what Sol and the fire do, a rush of flame when
// the fire gets something new to burn, and a hiss of steam when an answer puts it out. Nothing made here is a steady hiss or
// rumble, which sounds like a radio between stations. A browser that cannot play the recording gets a crackle made here in its place.
// It can also play music, one track for each hour of the player's own clock, changing when the hour does. The music is switched
// off for now (MUSIC_ON below), so nothing of it plays or downloads.
// Nothing plays before the player has pressed something, and nothing plays while the sound is switched off.

const SOUND_KEY = 'ignite-second-life-sound';
/** The notes the fire climbs: one for each rating, each higher than the last. */
const NOTES = [196, 247, 294, 370, 494];

/** The music is off for now: the game has no tracks yet that may go on the public website. `true` brings it back. */
const MUSIC_ON = false as boolean;
/** Where the 24 tracks are, and how each is named: "Midnight", "1 a.m." to "11 a.m.", "Noon", "1 p.m." to "11 p.m.". */
const SONGS = '/second life/songs/';
const songOf = (hour: number) => encodeURI(`${SONGS}${hour === 0 ? 'Midnight' : hour === 12 ? 'Noon' : `${hour % 12} ${hour < 12 ? 'a.m.' : 'p.m.'}`} (Sunny Weather) - Animal Crossing New Horizons OST.mp3`);
/** The recording of the campfire. It starts and ends softly, so nobody hears the place where it starts again. */
const CAMPFIRE_FILE = '/second%20life/Campfire.mp3';
/** How loud the recording is next to the other sounds, and how loud the crackle that stands in for it. */
const CAMPFIRE = 0.6;
const CRACKLE = 0.3;
/** How long the crackle made here is before it starts again: long enough that the ear does not catch the same pops coming round. */
const CAMPFIRE_SECONDS = 14;
/** How loud the music is next to the other sounds. */
const MUSIC = 0.5;

/**
 * Adds one snap of burning wood to `sound` at sample `at`: a click that rings at `pitch` (Hz) for about `long` seconds and is as
 * loud as `loud` at its peak. With `round` it may run past the end into the start, for a sound that goes round and round.
 */
function snap(sound: Float32Array, rate: number, at: number, pitch: number, long: number, loud: number, random: () => number, round: boolean) {
  const keep = Math.exp(-1 / (long * rate));
  const [first, second] = [2 * keep * Math.cos((2 * Math.PI * pitch) / rate), -keep * keep];
  const hit = Math.max(2, Math.round(rate * 0.0003));
  const ring = new Float32Array(Math.ceil(long * rate * 7) + hit);
  let [before, earlier, peak] = [0, 0, 0];
  for (let n = 0; n < ring.length; n++) {
    const now = (n < hit ? random() * 2 - 1 : 0) + first * before + second * earlier;
    [earlier, before] = [before, now];
    ring[n] = now;
    peak = Math.max(peak, Math.abs(now));
  }
  const scale = loud / (peak || 1);
  for (let n = 0; n < ring.length; n++) {
    const where = at + n;
    if (where < sound.length) sound[where] += ring[n] * scale;
    else if (round) sound[where % sound.length] += ring[n] * scale;
  }
}

/**
 * Fills `sound` with burning wood: about `busy` small crackles a second, which come in flurries with lulls between them, and
 * `pops` louder pops a second, each a sharp tick, a short knock and a few crackles after it.
 */
function crackle(sound: Float32Array, rate: number, { busy, pops }: { busy: number; pops: number }, random: () => number, round: boolean) {
  const seconds = sound.length / rate;
  const between = (least: number, most: number) => least + (most - least) * random();
  const small = (t: number, loud: number) => snap(sound, rate, Math.floor(t * rate), 1500 * 4.5 ** random(), between(0.0005, 0.0035), loud * (0.06 + 0.5 * random() ** 2.5), random, round);
  let [lively, changes] = [1, 0];
  for (let t = random() * 0.08; t < seconds; t += -Math.log(1 - random() * 0.999) / (busy * lively)) {
    if (t >= changes) { lively = between(0.2, 1.8); changes = t + between(0.4, 1.1); }
    small(t, 1);
  }
  for (let t = between(0.05, 0.6) / pops; t < seconds; t += between(0.4, 1.6) / pops) {
    const loud = between(0.35, 0.8);
    snap(sound, rate, Math.floor(t * rate), between(260, 800), between(0.006, 0.02), loud, random, round);
    snap(sound, rate, Math.floor(t * rate), between(2800, 5200), 0.0009, loud * between(0.4, 0.8), random, round);
    for (let after = Math.floor(between(1, 5)); after > 0; after--) small(t + between(0.02, 0.16), 1);
  }
}

/**
 * The campfire, as `seconds` of sound that can go round and round: wood that crackles and pops over flames that can barely be
 * heard. It is made of separate small sounds with quiet between them, which is what makes it a fire and not a hiss.
 */
export function campfireSound(rate: number, seconds: number, random: () => number = Math.random): Float32Array {
  const size = Math.floor(rate * seconds);
  const sound = new Float32Array(size);
  // The flames: a low, soft flutter that swells and sinks, with everything above a hum filtered away three times over so that
  // no hiss is left in it. Its end is blended into its start.
  const blend = Math.floor(rate * 0.3);
  const flames = new Float32Array(size + blend);
  const keep = (pitch: number) => Math.exp((-2 * Math.PI * pitch) / rate);
  const [lowKeep, underKeep, swellKeep] = [keep(150), keep(45), keep(1.6)];
  let [first, second, third, under, swell, power] = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < flames.length; i++) {
    first = first * lowKeep + (random() * 2 - 1) * (1 - lowKeep);
    second = second * lowKeep + first * (1 - lowKeep);
    third = third * lowKeep + second * (1 - lowKeep);
    under = under * underKeep + third * (1 - underKeep);
    swell = swell * swellKeep + (random() * 2 - 1) * (1 - swellKeep);
    flames[i] = (third - under) * (0.3 + Math.min(1, Math.abs(swell) * 60));
    power += flames[i] ** 2;
  }
  const soft = 0.016 / (Math.sqrt(power / flames.length) || 1);
  for (let i = 0; i < size; i++) sound[i] = soft * (i < blend ? flames[i] * (i / blend) + flames[size + i] * (1 - i / blend) : flames[i]);
  crackle(sound, rate, { busy: 6, pops: 0.55 }, random, true);
  let peak = 0;
  for (let i = 0; i < size; i++) peak = Math.max(peak, Math.abs(sound[i]));
  if (peak > 0.95) for (let i = 0; i < size; i++) sound[i] *= 0.95 / peak;
  return sound;
}

/**
 * A rush of flame, as `seconds` of sound: the fire takes a breath, roars up and sinks again. It is the soft, low part of a fire's
 * sound, with none of the snapping of wood in it. `heat`, from 0 to 1, makes it a bigger and brighter flame.
 */
export function flameSound(rate: number, seconds: number, heat: number, random: () => number = Math.random): Float32Array {
  const size = Math.ceil(rate * seconds);
  const sound = new Float32Array(size);
  // A bigger flame takes a longer breath before it roars.
  const rise = Math.min(seconds * 0.3, 0.09 + 0.13 * heat);
  // It is kept low and muffled, like a fire heard from beside it: anything brighter sounds like wind.
  const [dull, bright] = [130, 300 + 260 * heat];
  const underKeep = Math.exp((-2 * Math.PI * 55) / rate);
  let [keep, first, second, third, fourth, under, flutter, aim, until, peak] = [0, 0, 0, 0, 0, 0, 0.6, 0.6, 0, 0];
  for (let i = 0; i < size; i++) {
    const t = i / rate;
    // How far the flame is open: it opens fast and closes slowly, and an open flame sounds brighter.
    if (i % 32 === 0) keep = Math.exp((-2 * Math.PI * dull * (bright / dull) ** (t < rise ? (t / rise) ** 1.5 : (1 - (t - rise) / (seconds - rise)) ** 1.8)) / rate);
    first = first * keep + (random() * 2 - 1) * (1 - keep);
    second = second * keep + first * (1 - keep);
    // Filtered four times over, so that nothing airy is left above the roar.
    third = third * keep + second * (1 - keep);
    fourth = fourth * keep + third * (1 - keep);
    under = under * underKeep + fourth * (1 - underKeep);
    // A flame flutters: how loud it is wanders, many times a second. That is what tells it from the hiss of a radio.
    if (i >= until) { aim = 0.1 + 0.9 * random(); until = i + rate / (14 + 22 * random()); }
    flutter += (aim - flutter) * (90 / rate);
    const swell = (t < rise ? (t / rise) ** 2 : Math.exp(-(t - rise) / (seconds * 0.3))) * Math.min(1, (seconds - t) / (seconds * 0.15));
    // A duller sound is a quieter one, so it is made up for: the swell alone says how loud the flame is.
    sound[i] = ((fourth - under) * flutter * swell) / Math.sqrt(1 - keep);
    peak = Math.max(peak, Math.abs(sound[i]));
  }
  for (let i = 0; i < size; i++) sound[i] *= 0.95 / (peak || 1);
  return sound;
}

/**
 * Water on a fire, as `seconds` of sound: a hiss of steam that spits and thins away. It is the one sound here that is plain
 * noise, and it is over in a moment.
 */
export function steamSound(rate: number, seconds: number, random: () => number = Math.random): Float32Array {
  const size = Math.ceil(rate * seconds);
  const sound = new Float32Array(size);
  const lowKeep = Math.exp((-2 * Math.PI * 1700) / rate);
  let [topKeep, low, top, spit, aim, until, peak] = [0, 0, 0, 0.7, 0.7, 0, 0];
  for (let i = 0; i < size; i++) {
    const t = i / rate;
    const noise = random() * 2 - 1;
    // Only the top of the noise is kept, and less of it as the steam thins: "tsss", then "shhh".
    if (i % 32 === 0) topKeep = Math.exp((-2 * Math.PI * 9000 * (2400 / 9000) ** (t / seconds)) / rate);
    low = low * lowKeep + noise * (1 - lowKeep);
    top = top * topKeep + (noise - low) * (1 - topKeep);
    // It spits: the loudness jumps about, far faster than a flame's.
    if (i >= until) { aim = random() ** 2; until = i + rate / (40 + 90 * random()); }
    spit += (aim - spit) * (450 / rate);
    sound[i] = top * (0.3 + 0.7 * spit) * Math.min(1, t / 0.012) * Math.exp(-t / (seconds * 0.27)) * Math.min(1, (seconds - t) / 0.12);
    peak = Math.max(peak, Math.abs(sound[i]));
  }
  for (let i = 0; i < size; i++) sound[i] *= 0.95 / (peak || 1);
  return sound;
}

export const soundWanted = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };

export interface Sound {
  /** Call when the page opens. Most browsers keep a page silent until something on it is pressed; one that does not starts the campfire now. */
  early: () => void;
  /** Call after a press: most browsers only let sound start then. */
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
  /** The recording of the campfire, once the player has pressed something. `failed` when this browser cannot play it. */
  let fireside: { player: HTMLAudioElement; gain: GainNode; failed: boolean } | null = null;
  /** The recording's player. There is one for the whole visit, because a phone only lets a player start by itself after a press has started it once. */
  let camp: HTMLAudioElement | null = null;
  const campPlayer = () => {
    if (!camp) { camp = new Audio(CAMPFIRE_FILE); camp.loop = true; }
    return camp;
  };
  /** The game has been left: nothing may start any more. */
  let gone = false;
  /** The crackle made here, which stands in for a recording that cannot be played. */
  let burning: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** The music. There is one player for the whole visit, because a phone only lets a player start by itself after a press has started it once. */
  let music: { player: HTMLAudioElement; gain: GainNode; hour: number; missing: number; timer: number } | null = null;

  const fadeMusic = (to: number, seconds: number) => {
    if (!audio || !music) return;
    const { gain } = music.gain;
    gain.cancelScheduledValues(audio.currentTime);
    gain.setValueAtTime(gain.value, audio.currentTime);
    gain.linearRampToValueAtTime(to, audio.currentTime + seconds);
  };
  const startMusic = () => {
    if (!on || !music || document.hidden) return;
    void music.player.play().then(() => fadeMusic(MUSIC, 2.5)).catch(() => { /* No track for this hour, or the browser is not ready: the game goes on without music. */ });
  };
  /** Plays the track of the hour it is now. Called after every press, and a few times a minute to notice a new hour. */
  const playMusic = () => {
    if (!MUSIC_ON || !on || !audio || !out || document.hidden) return;
    if (!music) {
      const player = new Audio();
      player.loop = true;
      const gain = audio.createGain();
      gain.gain.value = 0;
      try { audio.createMediaElementSource(player).connect(gain).connect(out); } catch { return; }
      music = { player, gain, hour: -1, missing: -1, timer: window.setInterval(playMusic, 20_000) };
      player.addEventListener('error', () => { if (music) music.missing = music.hour; });
      document.addEventListener('visibilitychange', whenHidden);
    }
    const { player } = music;
    const hour = new Date().getHours();
    if (music.missing === hour) return;
    if (music.hour === hour) { if (player.paused) startMusic(); return; }
    const first = music.hour < 0 || player.paused;
    music.hour = hour;
    const change = () => {
      if (!music || music.hour !== hour) return;
      player.src = songOf(hour);
      startMusic();
    };
    // A new hour: the old track fades out before the new one starts.
    if (first) change();
    else { fadeMusic(0, 2); window.setTimeout(change, 2100); }
  };
  function whenHidden() {
    if (document.hidden) { music?.player.pause(); camp?.pause(); }
    else { playFire(); playMusic(); }
  }

  /** Starts the crackle made here, once. */
  const crackleOn = () => {
    if (burning || !audio || !out) return;
    const bed = audio.createBuffer(1, audio.sampleRate * CAMPFIRE_SECONDS, audio.sampleRate);
    bed.getChannelData(0).set(campfireSound(audio.sampleRate, CAMPFIRE_SECONDS));
    const source = audio.createBufferSource();
    source.buffer = bed;
    source.loop = true;
    const gain = audio.createGain();
    gain.gain.value = CRACKLE;
    source.connect(gain).connect(out);
    source.start();
    burning = { source, gain };
  };
  /** Plays the recording of the campfire from where it stopped. Called after every press, and when the page shows again. */
  function playFire() {
    if (!on || !audio || !out || document.hidden) return;
    if (!fireside) {
      const player = campPlayer();
      const gain = audio.createGain();
      gain.gain.value = CAMPFIRE;
      const state = { player, gain, failed: false };
      fireside = state;
      const fail = () => { state.failed = true; crackleOn(); };
      try { audio.createMediaElementSource(player).connect(gain).connect(out); } catch { fail(); return; }
      player.addEventListener('error', fail);
      document.addEventListener('visibilitychange', whenHidden);
    }
    if (!fireside.failed && fireside.player.paused) void fireside.player.play().catch(() => { /* Not ready yet, or no such file: the next press tries again. */ });
  }

  const wake = () => {
    if (!on) return;
    if (!audio) {
      const Maker = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Maker) return;
      try { audio = new Maker(); } catch { return; }
      out = audio.createGain();
      out.gain.value = 0.55;
      out.connect(audio.destination);
    }
    if (audio.state === 'suspended') void audio.resume().catch(() => {});
    // The campfire burns for as long as the page is open. It is the sound of the game: there is no music.
    playFire();
    playMusic();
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
  /** Plays a sound that was made here, once. */
  const play = (make: (rate: number) => Float32Array, loud: number, wait = 0) => {
    if (!on || !audio || !out) return;
    const sound = make(audio.sampleRate);
    const buffer = audio.createBuffer(1, sound.length, audio.sampleRate);
    buffer.getChannelData(0).set(sound);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const gain = audio.createGain();
    gain.gain.value = loud;
    source.connect(gain).connect(out);
    source.start(audio.currentTime + wait);
  };
  /** The fire roars up for a moment and sinks again: it has something new to burn. */
  const flame = (seconds: number, heat: number, loud: number, wait = 0) => play((rate) => flameSound(rate, seconds, heat), loud, wait);
  /** The campfire sinks to `low` of its loudness, stays there for `held` seconds and takes `back` seconds to come back. */
  const sink = (low: number, held: number, back: number) => {
    if (!audio) return;
    const at = audio.currentTime;
    for (const [gain, usual] of [[fireside?.gain, CAMPFIRE], [burning?.gain, CRACKLE]] as const) {
      if (!gain) continue;
      gain.gain.cancelScheduledValues(at);
      gain.gain.setValueAtTime(gain.gain.value, at);
      gain.gain.linearRampToValueAtTime(usual * low, at + 0.25);
      gain.gain.setValueAtTime(usual * low, at + 0.25 + held);
      gain.gain.linearRampToValueAtTime(usual, at + 0.25 + held + back);
    }
  };

  const cues: Record<Cue, (amount: number) => void> = {
    grab: () => tone(210, 120, 0.09, 0.25, 'triangle'),
    // The log leaves the hand: a soft falling whistle, higher and shorter for a harder throw.
    whoosh: (amount) => tone(520 + amount * 260, 170, 0.26 - amount * 0.08, 0.1 + amount * 0.06),
    knock: () => { tone(330, 150, 0.12, 0.5, 'triangle'); tone(660, 300, 0.06, 0.2, 'square'); },
    thump: (amount) => tone(120, 42, 0.22, 0.55 * amount),
    jump: () => tone(190, 560, 0.24, 0.22, 'triangle'),
    step: (amount) => tone(150, 70, 0.1, 0.3 * amount),
    impact: () => { tone(140, 48, 0.3, 0.6); flame(0.8, 0.3, 0.6, 0.02); },
    stage: (level) => {
      const note = NOTES[Math.max(1, Math.min(5, Math.round(level))) - 1];
      flame(0.75 + level * 0.1, level / 5, 0.45 + level * 0.09);
      tone(note, note, 0.7, 0.2, 'triangle');
      tone(note * 2, note * 2, 0.5, 0.09, 'sine');
      tone(note / 2, note / 2.2, 0.5, 0.25, 'sine');
    },
    // Nothing catches: the fire goes down with a hiss, as if water had been thrown on it, and slowly finds its voice again.
    fizzle: () => { sink(0.12, 1.4, 3); play((rate) => steamSound(rate, 1.6), 0.34); tone(220, 70, 0.7, 0.16, 'sawtooth'); },
    erupt: () => {
      tone(90, 30, 1.3, 0.75);
      flame(2.6, 1, 0.9);
      [494, 622, 740, 988].forEach((note, i) => tone(note, note, 1.6, 0.13, 'triangle', 0.08 + i * 0.07));
      for (let i = 0; i < 12; i++) tone(1400 + Math.random() * 2400, 900, 0.16, 0.05, 'sine', 0.3 + Math.random() * 1.4);
    },
  };

  return {
    // Only the recording is tried, with nothing else made yet: a browser that wants a press first refuses it, and then nothing is
    // left half started. The recording opens softly, so it is not heard louder in the moment before it is wired to the mixer.
    early: () => {
      if (!on || audio || document.hidden) return;
      void campPlayer().play().then(() => {
        if (gone || !on || document.hidden) camp?.pause();
        else wake();
      }, () => { /* Not before a press in this browser: the first press starts it. */ });
    },
    wake,
    setOn: (next) => {
      on = next;
      try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { /* Kept for this visit only. */ }
      if (next) wake();
      else {
        music?.player.pause();
        camp?.pause();
        if (audio?.state === 'running') void audio.suspend().catch(() => {});
      }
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
      document.removeEventListener('visibilitychange', whenHidden);
      if (music) {
        window.clearInterval(music.timer);
        music.player.pause();
        music.player.removeAttribute('src');
        music = null;
      }
      gone = true;
      camp?.pause();
      camp?.removeAttribute('src');
      camp = null;
      fireside = null;
      try { burning?.source.stop(); } catch { /* Already stopped. */ }
      void audio?.close().catch(() => {});
      audio = null;
    },
  };
}
