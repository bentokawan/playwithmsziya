// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { installSpatialNav, pickNext, type Rect } from './spatialNav';

const tile = (col: number, row: number): { id: string; rect: Rect } => ({
  id: `${col},${row}`,
  rect: { x: col * 120, y: row * 120, width: 100, height: 100 },
});
const grid = [0, 1].flatMap((r) => [0, 1, 2].map((c) => tile(c, r)));
const at = (id: string) => grid.find((g) => g.id === id)!.rect;

describe('pickNext', () => {
  it('moves right and down, nothing to the left of the first tile', () => {
    expect(pickNext(at('0,0'), grid, 'right')).toBe('1,0');
    expect(pickNext(at('0,0'), grid, 'down')).toBe('0,1');
    expect(pickNext(at('0,0'), grid, 'left')).toBeNull();
  });
  it('prefers the tile straight above', () => {
    expect(pickNext(at('1,1'), grid, 'up')).toBe('1,0');
  });
});

function setup() {
  document.body.innerHTML = '<button id="a"></button><button id="b"></button><input id="i">';
  const rects: Record<string, Rect> = {
    a: { x: 0, y: 0, width: 100, height: 100 },
    b: { x: 200, y: 0, width: 100, height: 100 },
    i: { x: 400, y: 0, width: 100, height: 100 },
  };
  for (const [id, r] of Object.entries(rects)) {
    document.getElementById(id)!.getBoundingClientRect = () =>
      ({ ...r, left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height }) as DOMRect;
  }
  return installSpatialNav(document);
}
const press = (el: Element, key = 'ArrowRight') => {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
};

describe('installSpatialNav', () => {
  let off: () => void = () => {};
  afterEach(() => off());

  it('moves focus with arrow keys', () => {
    off = setup();
    const a = document.getElementById('a')!;
    a.focus();
    press(a);
    expect(document.activeElement?.id).toBe('b');
  });
  it('ignores text fields', () => {
    off = setup();
    const i = document.getElementById('i')!;
    i.focus();
    press(i, 'ArrowLeft');
    expect(document.activeElement?.id).toBe('i');
  });
  it('ignores the page while an arrow-key game is mounted', () => {
    off = setup();
    document.body.insertAdjacentHTML('beforeend', '<div data-arrow-keys></div>');
    const a = document.getElementById('a')!;
    a.focus();
    press(a);
    expect(document.activeElement?.id).toBe('a');
  });
  it('ignores already-handled events', () => {
    off = setup();
    const a = document.getElementById('a')!;
    a.focus();
    a.addEventListener('keydown', (e) => e.preventDefault());
    press(a);
    expect(document.activeElement?.id).toBe('a');
  });
  it('still navigates inside an open dialog while an arrow-key game is mounted', () => {
    off = setup();
    document.body.insertAdjacentHTML('beforeend', '<div data-arrow-keys></div><dialog open></dialog>');
    const a = document.getElementById('a')!;
    a.focus();
    press(a);
    // dialog scope has no other focusables, so focus stays; the point is it is not blocked by the game guard
    const dlg = document.querySelector('dialog')!;
    dlg.innerHTML = '<button id="d1"></button><button id="d2"></button>';
    const rect = (x: number) =>
      ({ x, y: 0, width: 50, height: 50, left: x, top: 0, right: x + 50, bottom: 50 }) as DOMRect;
    document.getElementById('d1')!.getBoundingClientRect = () => rect(0);
    document.getElementById('d2')!.getBoundingClientRect = () => rect(100);
    const d1 = document.getElementById('d1')!;
    d1.focus();
    press(d1);
    expect(document.activeElement?.id).toBe('d2');
  });
  it('does nothing when nothing is focused (arrows keep scrolling the page)', () => {
    off = setup();
    (document.activeElement as HTMLElement | null)?.blur();
    const ev = press(document.body);
    expect(ev.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
  it('navigates away from a checkbox', () => {
    off = setup();
    document.body.insertAdjacentHTML('beforeend', '<input id="c" type="checkbox">');
    const c = document.getElementById('c')!;
    c.getBoundingClientRect = () =>
      ({ x: 0, y: 200, width: 50, height: 50, left: 0, top: 200, right: 50, bottom: 250 }) as DOMRect;
    document.getElementById('a')!.getBoundingClientRect = () =>
      ({ x: 200, y: 200, width: 50, height: 50, left: 200, top: 200, right: 250, bottom: 250 }) as DOMRect;
    c.focus();
    press(c);
    expect(document.activeElement?.id).toBe('a');
  });
});
