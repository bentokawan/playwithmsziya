// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from './AudioManager';

describe('AudioManager visibility', () => {
  it('does not replay a one-shot scene track (result jingle) that already ended', async () => {
    const play = vi.fn(async () => {});
    const el = { crossOrigin: '', loop: false, preload: '', src: '', ended: true, paused: true, play, pause: vi.fn(), load: vi.fn(), removeAttribute: vi.fn() };
    const ctx = {
      state: 'running',
      destination: {},
      resume: vi.fn(async () => {}),
      suspend: vi.fn(async () => {}),
      close: vi.fn(async () => {}),
      createGain: () => ({ gain: { value: 1 }, connect: vi.fn() }),
      createMediaElementSource: () => ({ connect: vi.fn() }),
    };
    const audio = new AudioManager({
      createContext: () => ctx as unknown as AudioContext,
      createMediaElement: () => el as unknown as HTMLAudioElement,
      isDev: false,
      urlResolver: { sceneAudioUrl: (id) => `/${id}.mp3`, speechUrl: () => null },
    });
    audio.setScene({ music: 'result-jingle', ambient: null, loop: false });
    play.mockClear();

    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(play).not.toHaveBeenCalled();
    audio.dispose();
  });
});
