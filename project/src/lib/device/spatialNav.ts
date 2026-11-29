export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export type Dir = 'up' | 'down' | 'left' | 'right';

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};
const FOCUSABLE =
  'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), input, select, textarea';

const TEXT_FIELD =
  'textarea, select, [contenteditable], input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset])';

const center = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

/** Closest candidate strictly in `dir` from `from`; cross-axis offset counts double. */
export function pickNext<T>(
  from: Rect,
  candidates: readonly { id: T; rect: Rect }[],
  dir: Dir,
): T | null {
  const c = center(from);
  let best: T | null = null;
  let bestScore = Infinity;
  for (const cand of candidates) {
    const p = center(cand.rect);
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const primary = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    if (primary <= 0) continue;
    const cross = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    const score = primary + 2 * cross;
    if (score < bestScore) {
      bestScore = score;
      best = cand.id;
    }
  }
  return best;
}

/** D-pad / arrow-key focus movement for smart TV remotes. Returns cleanup. */
export function installSpatialNav(doc: Document): () => void {
  const onKey = (e: KeyboardEvent) => {
    const dir = KEY_DIR[e.key];
    if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const dialog = doc.querySelector('dialog[open]');
    // A game that owns the arrow keys (e.g. the maze) is mounted: stay out of its way,
    // unless a dialog is open on top of it.
    if (!dialog && doc.querySelector('[data-arrow-keys]')) return;
    const active = doc.activeElement;
    // Nothing focused (body): leave arrows to the page (scrolling).
    if (!(active instanceof HTMLElement) || active === doc.body || active.matches(TEXT_FIELD)) return;
    const scope = dialog ?? doc;
    const candidates = Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE))
      .filter((el) => el !== active)
      .map((el) => ({ id: el, rect: el.getBoundingClientRect() }))
      .filter((c) => c.rect.width > 0 && c.rect.height > 0);
    const next = pickNext(active.getBoundingClientRect(), candidates, dir);
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  doc.addEventListener('keydown', onKey);
  return () => doc.removeEventListener('keydown', onKey);
}
