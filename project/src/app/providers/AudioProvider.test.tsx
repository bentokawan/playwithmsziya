// @vitest-environment jsdom
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AudioManager } from '@/lib/audio/AudioManager';
import { ContentProvider } from '@/lib/content/ContentProvider';
import { AudioProvider } from './AudioProvider';
import { PreferencesProvider } from './PreferencesProvider';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('AudioProvider', () => {
  it('does not dispose the manager on StrictMode remount', async () => {
    const spy = vi.spyOn(AudioManager.prototype, 'dispose');
    const host = document.createElement('div');
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <StrictMode>
          <PreferencesProvider>
            <ContentProvider>
              <AudioProvider>
                <div />
              </AudioProvider>
            </ContentProvider>
          </PreferencesProvider>
        </StrictMode>,
      );
    });
    expect(spy).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
});
