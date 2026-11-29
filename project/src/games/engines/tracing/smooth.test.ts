import { describe, expect, it } from 'vitest';
import { DIGIT_GLYPHS } from '@/content/glyphs/digits';
import { HIJAIYYAH_GLYPHS } from '@/content/glyphs/hijaiyyah';
import { LATIN_LOWER_GLYPHS } from '@/content/glyphs/latin-lower';
import { LATIN_UPPER_GLYPHS } from '@/content/glyphs/latin-upper';
import type { GlyphPoint } from '@/content/glyphs/types';
import { smoothPolyline } from './smooth';
import { dist, prepareGlyph, type Point } from './tracing';

function maxTurnDeg(pts: readonly Point[]): number {
  let max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const ax = pts[i].x - pts[i - 1].x;
    const ay = pts[i].y - pts[i - 1].y;
    const bx = pts[i + 1].x - pts[i].x;
    const by = pts[i + 1].y - pts[i].y;
    if (Math.hypot(ax, ay) === 0 || Math.hypot(bx, by) === 0) continue;
    const d = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
    max = Math.max(max, (d * 180) / Math.PI);
  }
  return max;
}

function toPoints(pts: readonly GlyphPoint[]): Point[] {
  return pts.map(([x, y]) => ({ x, y }));
}

describe('smoothPolyline', () => {
  const cPts = LATIN_LOWER_GLYPHS.c.strokes[0].points;

  it('keeps endpoints', () => {
    const out = smoothPolyline(cPts);
    expect(dist(out[0], toPoints(cPts)[0])).toBeLessThan(0.01);
    expect(dist(out[out.length - 1], toPoints(cPts)[cPts.length - 1])).toBeLessThan(0.01);
  });

  it('keeps sharp corners', () => {
    const out = smoothPolyline([[28, 14], [28, 86], [74, 86]]);
    expect(out.some((p) => dist(p, { x: 28, y: 86 }) < 0.5)).toBe(true);
  });

  it('smooths curves', () => {
    expect(maxTurnDeg(toPoints(cPts))).toBeGreaterThan(25);
    expect(maxTurnDeg(smoothPolyline(cPts))).toBeLessThan(12);
  });

  it('stays in bounds', () => {
    const all = [LATIN_UPPER_GLYPHS, LATIN_LOWER_GLYPHS, HIJAIYYAH_GLYPHS, DIGIT_GLYPHS];
    for (const set of all) {
      for (const g of Object.values(set)) {
        for (const s of g.strokes) {
          if (s.dot) continue;
          for (const p of smoothPolyline(s.points)) {
            expect(p.x).toBeGreaterThanOrEqual(8);
            expect(p.x).toBeLessThanOrEqual(92);
            expect(p.y).toBeGreaterThanOrEqual(8);
            expect(p.y).toBeLessThanOrEqual(92);
          }
        }
      }
    }
  });
});

describe('prepareGlyph sampling', () => {
  it('spaces samples evenly so 30 samples reach about 30 units', () => {
    const all = [LATIN_UPPER_GLYPHS, LATIN_LOWER_GLYPHS, HIJAIYYAH_GLYPHS, DIGIT_GLYPHS];
    for (const set of all) {
      for (const g of Object.values(set)) {
        for (const s of prepareGlyph(g).strokes) {
          if (s.dot || s.samples.length < 32) continue;
          for (let i = 0; i + 30 < s.samples.length; i += 5) {
            let path = 0;
            for (let k = i; k < i + 30; k++) path += dist(s.samples[k], s.samples[k + 1]);
            expect(path).toBeGreaterThan(28);
          }
        }
      }
    }
  });
});

describe('hijaiyyah loop letters', () => {
  it('draws strokes marked curve without kinks', () => {
    const ids = ['fa', 'qaf', 'waw', 'mim', 'ya', 'nun', 'haa'] as const;
    for (const id of ids) {
      const curves = HIJAIYYAH_GLYPHS[id].strokes.filter((s) => s.curve);
      expect(curves.length, id).toBeGreaterThan(0);
      for (const stroke of curves) {
        const [prep] = prepareGlyph({ id, strokes: [stroke] }).strokes;
        expect(maxTurnDeg(prep.samples), id).toBeLessThan(20);
      }
    }
  });
});
