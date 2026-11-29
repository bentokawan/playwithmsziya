import type { Glyph } from '@/content/glyphs/types';
import type { DifficultyId } from '@/lib/session/session';
import { smoothPolyline } from './smooth';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface PreparedStroke {
  readonly samples: readonly Point[];
  readonly dot: boolean;
}

export interface PreparedGlyph {
  readonly id: string;
  readonly strokes: readonly PreparedStroke[];
}

export interface TraceState {
  readonly strokeIndex: number;
  readonly progress: number;
  readonly done: boolean;
  readonly rejectedStarts: number;
  readonly active: boolean;
}

export const INITIAL_TRACE_STATE: TraceState = {
  strokeIndex: 0,
  progress: 0,
  done: false,
  rejectedStarts: 0,
  active: false,
};

export const START_RADIUS_FACTOR = 2.5;
export const SAMPLE_STEP = 1;
// Same ~30-unit reach as the old 15 samples at step 2.
export const LOOKAHEAD_SAMPLES = 30;
export const COMPLETE_RATIO = 0.9;

export function toleranceForLevel(difficulty: DifficultyId, thickLines = false): number {
  const base = difficulty === 'mudah' ? 14 : difficulty === 'sedang' ? 11 : 9;
  return thickLines ? base * 1.3 : base;
}

export function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Even arc-length resampling: one sample every `step` units, endpoint kept. */
function resamplePolyline(points: readonly Point[], step = SAMPLE_STEP): Point[] {
  if (points.length <= 1) return [...points];

  const out: Point[] = [points[0]];
  let carried = 0; // distance travelled since the last emitted sample
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const segLen = dist(p0, p1);
    if (segLen === 0) continue;
    let at = step - carried;
    while (at <= segLen) {
      const t = at / segLen;
      out.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t });
      at += step;
    }
    carried = segLen - (at - step);
  }
  const end = points[points.length - 1];
  const last = out[out.length - 1];
  if (dist(last, end) < step * 0.3 && out.length > 1) out[out.length - 1] = end;
  else if (dist(last, end) > 0) out.push(end);
  return out;
}

export function prepareGlyph(glyph: Glyph): PreparedGlyph {
  return {
    id: glyph.id,
    strokes: glyph.strokes.map((s) => ({
      samples: s.dot
        ? [{ x: s.points[0][0], y: s.points[0][1] }]
        : resamplePolyline(smoothPolyline(s.points, s.curve ? 181 : undefined)),
      dot: Boolean(s.dot),
    })),
  };
}

function advanceStroke(state: TraceState, prepared: PreparedGlyph): TraceState {
  const nextStroke = state.strokeIndex + 1;
  if (nextStroke >= prepared.strokes.length) {
    return {
      ...state,
      strokeIndex: nextStroke,
      progress: 0,
      done: true,
      active: false,
    };
  }
  return {
    ...state,
    strokeIndex: nextStroke,
    progress: 0,
    active: false,
  };
}

export function pointerDown(
  state: TraceState,
  prepared: PreparedGlyph,
  p: Point,
  tol: number,
): { readonly state: TraceState; readonly accepted: boolean; readonly strokeCompleted: boolean } {
  if (state.done) return { state, accepted: false, strokeCompleted: false };
  const stroke = prepared.strokes[state.strokeIndex];
  if (!stroke || stroke.samples.length === 0) {
    return { state, accepted: false, strokeCompleted: false };
  }

  const target = stroke.samples[Math.min(state.progress, stroke.samples.length - 1)];
  if (dist(p, target) <= tol * START_RADIUS_FACTOR) {
    if (stroke.dot) {
      return {
        state: advanceStroke(state, prepared),
        accepted: true,
        strokeCompleted: true,
      };
    }
    return {
      state: { ...state, active: true },
      accepted: true,
      strokeCompleted: false,
    };
  }

  return {
    state: { ...state, rejectedStarts: state.rejectedStarts + 1, active: false },
    accepted: false,
    strokeCompleted: false,
  };
}

export function pointerMove(
  state: TraceState,
  prepared: PreparedGlyph,
  p: Point,
  tol: number,
): { readonly state: TraceState; readonly strokeCompleted: boolean } {
  if (state.done || !state.active) return { state, strokeCompleted: false };
  const stroke = prepared.strokes[state.strokeIndex];
  if (!stroke) return { state, strokeCompleted: false };

  const maxLookahead = Math.min(stroke.samples.length - 1, state.progress + LOOKAHEAD_SAMPLES);
  let best = state.progress;
  let closest = Math.min(tol, dist(p, stroke.samples[best]));
  for (let j = state.progress + 1; j <= maxLookahead; j++) {
    const distance = dist(p, stroke.samples[j]);
    if (distance < closest) {
      best = j;
      closest = distance;
    }
  }

  if (best === state.progress) {
    return { state, strokeCompleted: false };
  }

  if (best >= Math.ceil(COMPLETE_RATIO * (stroke.samples.length - 1))) {
    return { state: advanceStroke(state, prepared), strokeCompleted: true };
  }

  return {
    state: { ...state, progress: best },
    strokeCompleted: false,
  };
}

export function traceSegment(
  state: TraceState,
  prepared: PreparedGlyph,
  from: Point,
  to: Point,
  tol: number,
): ReturnType<typeof pointerMove> {
  const steps = Math.min(32, Math.max(1, Math.ceil(dist(from, to) / 4)));
  for (let i = 1; i <= steps; i++) {
    const fraction = i / steps;
    const result = pointerMove(
      state,
      prepared,
      {
        x: from.x + (to.x - from.x) * fraction,
        y: from.y + (to.y - from.y) * fraction,
      },
      tol,
    );
    if (result.strokeCompleted) return result;
    state = result.state;
  }
  return { state, strokeCompleted: false };
}

export function pointerUp(state: TraceState): TraceState {
  if (!state.active) return state;
  return { ...state, active: false };
}
