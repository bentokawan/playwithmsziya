import type { GlyphPoint } from '@/content/glyphs/types';
import type { Point } from './tracing';

const toP = (p: GlyphPoint): Point => ({ x: p[0], y: p[1] });
const len = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function turnDeg(a: Point, b: Point, c: Point): number {
  const ax = b.x - a.x;
  const ay = b.y - a.y;
  const bx = c.x - b.x;
  const by = c.y - b.y;
  return (Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) * 180) / Math.PI;
}

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Barry–Goldman evaluation of a centripetal Catmull-Rom span p1→p2 at u in [0,1]. */
function spanPoint(p0: Point, p1: Point, p2: Point, p3: Point, u: number): Point {
  const t0 = 0;
  const t1 = t0 + Math.max(1e-4, Math.sqrt(len(p0, p1)));
  const t2 = t1 + Math.max(1e-4, Math.sqrt(len(p1, p2)));
  const t3 = t2 + Math.max(1e-4, Math.sqrt(len(p2, p3)));
  const t = t1 + (t2 - t1) * u;
  const a1 = lerp(p0, p1, (t - t0) / (t1 - t0));
  const a2 = lerp(p1, p2, (t - t1) / (t2 - t1));
  const a3 = lerp(p2, p3, (t - t2) / (t3 - t2));
  const b1 = lerp(a1, a2, (t - t0) / (t2 - t0));
  const b2 = lerp(a2, a3, (t - t1) / (t3 - t1));
  return lerp(b1, b2, (t - t1) / (t2 - t1));
}

function smoothSection(pts: readonly Point[], perSegment: number): Point[] {
  if (pts.length < 3) return [...pts];
  const n = pts.length;
  const first = { x: 2 * pts[0].x - pts[1].x, y: 2 * pts[0].y - pts[1].y };
  const last = { x: 2 * pts[n - 1].x - pts[n - 2].x, y: 2 * pts[n - 1].y - pts[n - 2].y };
  const ext = [first, ...pts, last];
  const out: Point[] = [pts[0]];
  for (let i = 1; i < n; i++) {
    for (let s = 1; s <= perSegment; s++) {
      out.push(
        s === perSegment
          ? pts[i]
          : spanPoint(ext[i - 1], ext[i], ext[i + 1], ext[i + 2], s / perSegment),
      );
    }
  }
  return out;
}

/**
 * Turns a coarse glyph polyline into a smooth dense path: centripetal Catmull-Rom through the
 * points, with sections split at corners (turn >= cornerDeg) so real corners stay sharp.
 */
export function smoothPolyline(
  points: readonly GlyphPoint[],
  cornerDeg = 70,
  perSegment = 10,
): Point[] {
  const pts = points.map(toP);
  if (pts.length < 3) return pts;
  const out: Point[] = [];
  let start = 0;
  for (let i = 1; i < pts.length; i++) {
    const isCorner = i === pts.length - 1 || turnDeg(pts[i - 1], pts[i], pts[i + 1]) >= cornerDeg;
    if (!isCorner) continue;
    const section = smoothSection(pts.slice(start, i + 1), perSegment);
    out.push(...(out.length > 0 ? section.slice(1) : section));
    start = i;
  }
  return out;
}
