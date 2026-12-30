/**
 * Sample-exact looping through Web Audio. A looping HTML5 `<audio>` element drops out for a few
 * milliseconds each time it wraps (about 5 ms measured in Chromium), which a steady drone lays bare
 * as a click. A decoded buffer wraps from its last sample straight onto its first.
 *
 * The price is memory: a decoded track is held whole, uncompressed (about 23 MB a minute). So this
 * is for the background tracks alone; the title music and the Katabasis score stay on `<audio>`.
 */

/** The rate the tracks are recorded at: decoding to it keeps every sample, the seam's included. */
const SAMPLE_RATE = 48_000;
/** How closely the gain follows a volume change: long enough that stepped fades never crackle. */
const SMOOTHING_S = 0.015;
/** How long a stopped loop sounds on, so the last of its fade is smoothed out too. */
const STOP_TAIL_S = 0.1;

const loads = new Map<string, Promise<AudioBuffer | null>>();

/**
 * Fetch and decode `src`, once: every later call shares the same buffer. Resolves to null where Web
 * Audio is missing (tests) or the load fails; a failed load is forgotten, so asking again retries.
 * Decoding needs no user gesture, so it can be done while the title menu is still up.
 */
export function loadLoop(src: string): Promise<AudioBuffer | null> {
  const known = loads.get(src);
  if (known) return known;
  const load = (async (): Promise<AudioBuffer | null> => {
    if (typeof OfflineAudioContext === 'undefined') return null;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const decoder = new OfflineAudioContext(2, 1, SAMPLE_RATE);
      return await decoder.decodeAudioData(await res.arrayBuffer());
    } catch {
      loads.delete(src);
      return null;
    }
  })();
  loads.set(src, load);
  return load;
}

/** One sounding loop. */
export interface LoopVoice {
  setVolume(volume: number): void;
  /** Stop it for good; `startLoop` again plays the track from its beginning. */
  stop(): void;
}

let context: AudioContext | null = null;

/**
 * Start `buffer` from its beginning, looping, silent until `setVolume`. The live context is made
 * here, not at load: a loop first starts once the player has pressed something, so the browser lets
 * it sound.
 */
export function startLoop(buffer: AudioBuffer): LoopVoice {
  context ??= new AudioContext({ sampleRate: SAMPLE_RATE });
  const ctx = context;
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  source.onended = () => gain.disconnect();
  source.start();
  return {
    setVolume: (volume) => gain.gain.setTargetAtTime(volume, ctx.currentTime, SMOOTHING_S),
    stop: () => source.stop(ctx.currentTime + STOP_TAIL_S),
  };
}
