// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AudioProvider } from '@/app/providers/AudioProvider';
import { PreferencesProvider } from '@/app/providers/PreferencesProvider';
import { ContentProvider } from '@/lib/content/ContentProvider';
import { NotFoundPage } from './NotFoundPage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('NotFoundPage', () => {
  it('shows a heading and a way back home', async () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <PreferencesProvider>
          <ContentProvider>
            <AudioProvider>
              <MemoryRouter>
                <NotFoundPage />
              </MemoryRouter>
            </AudioProvider>
          </ContentProvider>
        </PreferencesProvider>,
      );
    });
    expect(host.querySelector('h1')?.textContent).toBeTruthy();
    expect(host.querySelector('button')).not.toBeNull();
    await act(async () => root.unmount());
  });
});
