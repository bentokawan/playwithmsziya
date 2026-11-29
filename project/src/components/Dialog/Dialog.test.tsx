// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => vi.useRealTimers());

describe('Dialog', () => {
  it('scrolls a focused text field into view', async () => {
    vi.useFakeTimers();
    const scroll = vi.fn();
    HTMLElement.prototype.scrollIntoView = scroll;
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <Dialog open onClose={() => {}} labelledBy="t">
          <h2 id="t">x</h2>
          <input data-testid="f" />
        </Dialog>,
      );
    });
    const input = host.querySelector('input')!;
    await act(async () => {
      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      vi.advanceTimersByTime(400);
    });
    expect(scroll).toHaveBeenCalledWith({ block: 'center' });
    await act(async () => root.unmount());
  });
});
