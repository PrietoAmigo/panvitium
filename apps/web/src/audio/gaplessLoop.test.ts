import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The nodes `startLoop` built, for reading back. */
const sources: FakeSource[] = [];
const gains: FakeGain[] = [];

class FakeGain {
  gain = { value: 1, setTargetAtTime: vi.fn() };
  connect = vi.fn();
  disconnect = vi.fn();
}
class FakeSource {
  buffer: unknown = null;
  loop = false;
  onended: (() => void) | null = null;
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}
const contexts = vi.fn();
class FakeContext {
  state = 'suspended';
  currentTime = 7;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  constructor(options: unknown) {
    contexts(options);
  }
  createGain(): FakeGain {
    const g = new FakeGain();
    gains.push(g);
    return g;
  }
  createBufferSource(): FakeSource {
    const s = new FakeSource();
    sources.push(s);
    return s;
  }
}
const decode = vi.fn((bytes: unknown) => Promise.resolve({ decoded: bytes }));
class FakeOffline {
  decodeAudioData = decode;
}
const fetched = vi.fn((src: string) =>
  Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(`bytes:${src}`) }),
);

// A fresh module each time: it holds the shared context and the loaded buffers.
const load = (): Promise<typeof import('./gaplessLoop.js')> => import('./gaplessLoop.js');

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  sources.length = 0;
  gains.length = 0;
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('OfflineAudioContext', FakeOffline);
  vi.stubGlobal('fetch', fetched);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadLoop', () => {
  it('fetches and decodes a track once, whoever asks', async () => {
    const { loadLoop } = await load();
    const [a, b] = await Promise.all([loadLoop('/a.mp3'), loadLoop('/a.mp3')]);
    expect(a).toEqual({ decoded: 'bytes:/a.mp3' });
    expect(b).toBe(a);
    expect(fetched).toHaveBeenCalledTimes(1);
    // Nothing live is opened to decode: that would need a user gesture.
    expect(contexts).not.toHaveBeenCalled();
  });

  it('resolves to nothing on a failed load, and tries again when asked again', async () => {
    const { loadLoop } = await load();
    fetched.mockRejectedValueOnce(new Error('offline'));
    expect(await loadLoop('/a.mp3')).toBeNull();
    decode.mockRejectedValueOnce(new Error('not audio'));
    expect(await loadLoop('/a.mp3')).toBeNull();
    expect(await loadLoop('/a.mp3')).toEqual({ decoded: 'bytes:/a.mp3' });
  });

  it('does without Web Audio', async () => {
    vi.stubGlobal('OfflineAudioContext', undefined);
    const { loadLoop } = await load();
    expect(await loadLoop('/a.mp3')).toBeNull();
    expect(fetched).not.toHaveBeenCalled();
  });
});

describe('startLoop', () => {
  const buffer = { duration: 60 } as unknown as AudioBuffer;

  it('loops the whole buffer from its beginning, silent until told otherwise', async () => {
    const { startLoop } = await load();
    const voice = startLoop(buffer);
    expect(sources[0]).toMatchObject({ buffer, loop: true });
    expect(sources[0]!.start).toHaveBeenCalledWith();
    expect(sources[0]!.connect).toHaveBeenCalledWith(gains[0]);
    expect(gains[0]!.gain.value).toBe(0);
    voice.setVolume(0.3);
    expect(gains[0]!.gain.setTargetAtTime).toHaveBeenCalledWith(0.3, 7, expect.any(Number));
  });

  it('shares one context at the recorded rate between loops, and lets go of a stopped one', async () => {
    const { startLoop } = await load();
    startLoop(buffer);
    startLoop(buffer).stop();
    expect(contexts).toHaveBeenCalledTimes(1);
    expect(contexts).toHaveBeenCalledWith({ sampleRate: 48_000 });
    expect(sources[0]!.stop).not.toHaveBeenCalled();
    expect(sources[1]!.stop.mock.calls[0]![0]).toBeGreaterThan(7);
    sources[1]!.onended?.();
    expect(gains[1]!.disconnect).toHaveBeenCalled();
  });
});
