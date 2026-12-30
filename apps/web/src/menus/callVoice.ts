import { CALL_AUDIO_BASE, CALL_IN_BY_ID } from './calls-in.data.js';

/**
 * The ringing call's recording, fetched ahead of the answer. Loading only on the answer left a slow
 * connection silent: the call stage's safety timer could offer the options before a sound arrived.
 * The scheduler (`useIncomingCall`) starts the download with the ring, and the stage
 * (`SmartphoneCallIn`) plays that same element. One is held at a time, until the next ring replaces
 * it, so a remount of the stage (StrictMode) finds it again.
 */
let held: { src: string; el: HTMLAudioElement } | null = null;

/** Start downloading an incoming call's opening recording (nothing for a typed or unknown call). */
export function preloadCallVoice(callId: string): void {
  const call = CALL_IN_BY_ID[callId];
  if (!call?.audio) return;
  const src = `${CALL_AUDIO_BASE}${call.recording ?? call.id}.mp3`;
  try {
    const el = new Audio(src);
    el.preload = 'auto';
    held = { src, el };
  } catch {
    /* no Audio (SSR/test): the stage falls back on its own */
  }
}

/**
 * The element that plays `src`: the one already downloading, or a fresh one. A download that failed
 * during the ring is not reused, so answering tries it again. A reused element may be past its
 * `loadedmetadata`, so check `readyState` as well as listening for it.
 */
export function callVoice(src: string): HTMLAudioElement {
  if (held?.src === src && !held.el.error) return held.el;
  const el = new Audio(src);
  el.preload = 'auto';
  return el;
}
