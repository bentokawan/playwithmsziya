import type { Point } from './tracing';

type XY = { readonly clientX: number; readonly clientY: number };

export interface MoveEventLike extends XY {
  readonly getCoalescedEvents?: () => readonly XY[];
}

type RectLike = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

/** Logical 0-100 points for every sample the browser recorded since the last move event. */
export function movePoints(e: MoveEventLike, rect: RectLike): Point[] {
  const co = e.getCoalescedEvents?.();
  const src: readonly XY[] = co && co.length > 0 ? co : [e];
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  return src.map((p) => ({
    x: ((p.clientX - rect.left) / w) * 100,
    y: ((p.clientY - rect.top) / h) * 100,
  }));
}
