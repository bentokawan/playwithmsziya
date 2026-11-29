import { describe, expect, it } from 'vitest';
import { movePoints } from './pointer';

const rect = { left: 0, top: 0, width: 200, height: 200 };

describe('movePoints', () => {
  it('falls back to the event itself without getCoalescedEvents', () => {
    expect(movePoints({ clientX: 100, clientY: 50 }, rect)).toEqual([{ x: 50, y: 25 }]);
  });

  it('returns all coalesced points in order', () => {
    const e = {
      clientX: 60,
      clientY: 60,
      getCoalescedEvents: () => [
        { clientX: 20, clientY: 20 },
        { clientX: 40, clientY: 40 },
        { clientX: 60, clientY: 60 },
      ],
    };
    expect(movePoints(e, rect).map((p) => p.x)).toEqual([10, 20, 30]);
  });

  it('falls back when the coalesced list is empty', () => {
    const e = { clientX: 100, clientY: 100, getCoalescedEvents: () => [] };
    expect(movePoints(e, rect)).toEqual([{ x: 50, y: 50 }]);
  });
});
