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
});
