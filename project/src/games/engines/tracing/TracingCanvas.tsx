import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAudio } from '@/app/providers/useAudio';
import { BlockButton } from '@/components/BlockButton/BlockButton';
import type { Glyph } from '@/content/glyphs/types';
import { DUR } from '@/design/motion';
import { useT } from '@/i18n/useT';
import type { DifficultyId, PlayerNumber } from '@/lib/session/session';
import { createFrameScheduler, type FrameScheduler } from './frameScheduler';
import { movePoints } from './pointer';
import {
  INITIAL_TRACE_STATE,
  pointerDown,
  pointerMove,
  pointerUp,
  prepareGlyph,
  toleranceForLevel,
  type Point,
  type PreparedGlyph,
  type TraceState,
} from './tracing';
import styles from './TracingCanvas.module.css';

export interface TracingCanvasProps {
  readonly glyph: Glyph;
  readonly difficulty: DifficultyId;
  readonly player: PlayerNumber;
  readonly thickLines: boolean;
  readonly calmMotion: boolean;
  readonly onComplete: (info: { readonly attempts: number; readonly firstTry: boolean }) => void;
}

// Must stay clearly visible on the white card (old #EAF7FF was near-invisible).
const TRACK_COL = '#CFE7F8';
const GUIDE_COL = '#4FA9E0';

function strokePath(
  ctx: CanvasRenderingContext2D,
  pts: readonly Point[],
  scale: number,
  endIdx = pts.length - 1,
): void {
  ctx.beginPath();
  if (endIdx < 0 || pts.length === 0) return;
  ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
  for (let i = 1; i < endIdx; i++) {
    const mx = ((pts[i].x + pts[i + 1].x) / 2) * scale;
    const my = ((pts[i].y + pts[i + 1].y) / 2) * scale;
    ctx.quadraticCurveTo(pts[i].x * scale, pts[i].y * scale, mx, my);
  }
  const end = pts[Math.min(endIdx, pts.length - 1)];
  ctx.lineTo(end.x * scale, end.y * scale);
}

function getTargetPoint(prepared: PreparedGlyph, state: TraceState): Point | null {
  if (state.done) return null;
  const stroke = prepared.strokes[state.strokeIndex];
  if (!stroke || stroke.samples.length === 0) return null;
  return stroke.samples[Math.min(state.progress, stroke.samples.length - 1)];
}

export function TracingCanvas({
  glyph,
  difficulty,
  player,
  thickLines,
  calmMotion,
  onComplete,
}: TracingCanvasProps) {
  const audio = useAudio();
  const t = useT();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prepared = useMemo(() => prepareGlyph(glyph), [glyph]);
  const tol = toleranceForLevel(difficulty, thickLines);
  // Drawn width is independent of the (invisible) hit tolerance, or letters turn into blobs.
  const trackW = Math.min(10, Math.max(6, tol * 0.75));

  const stateRef = useRef<TraceState>(INITIAL_TRACE_STATE);
  const activePointerRef = useRef<number | null>(null);
  const schedulerRef = useRef<FrameScheduler | null>(null);
  const completedRef = useRef(false);
  const completeTimerRef = useRef<number | null>(null);
  const [doneUi, setDoneUi] = useState(false);
  const [dotUi, setDotUi] = useState<{ readonly point: Point | null; readonly active: boolean }>(
    () => ({
      point: getTargetPoint(prepared, INITIAL_TRACE_STATE),
      active: false,
    }),
  );

  const syncDotUi = useCallback(
    (st: TraceState) => {
      setDotUi({
        point: getTargetPoint(prepared, st),
        active: st.active,
      });
    },
    [prepared],
  );

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssSize = canvas.width / dpr;
    if (cssSize <= 0) return;

    const scale = cssSize / 100;
    const st = stateRef.current;
    const fillCol = st.done ? '#1F9E5C' : player === 2 ? '#E8458B' : '#0A8FD6';

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    // 1. Base track + dashed sky-300 center line
    for (let i = 0; i < prepared.strokes.length; i++) {
      const s = prepared.strokes[i];
      if (s.dot) {
        const pt = s.samples[0];
        const dotRadius = Math.min(trackW * 0.5, 5);
        ctx.beginPath();
        ctx.arc(pt.x * scale, pt.y * scale, dotRadius * scale, 0, Math.PI * 2);
        ctx.fillStyle = i < st.strokeIndex || st.done ? fillCol : TRACK_COL;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, 0.8 * scale);
        ctx.strokeStyle = GUIDE_COL;
        ctx.stroke();
        continue;
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = trackW * scale;
      ctx.strokeStyle = TRACK_COL;
      ctx.setLineDash([]);
      strokePath(ctx, s.samples, scale);
      ctx.stroke();

      ctx.lineWidth = Math.max(1.5, 1.2 * scale);
      ctx.strokeStyle = GUIDE_COL;
      ctx.setLineDash([6, 6]);
      strokePath(ctx, s.samples, scale);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Filled progress
    for (let i = 0; i < prepared.strokes.length; i++) {
      const s = prepared.strokes[i];
      if (s.dot) continue;
      if (i > st.strokeIndex && !st.done) continue;
      const endIdx = i < st.strokeIndex || st.done ? s.samples.length - 1 : st.progress;
      if (endIdx <= 0) continue;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = trackW * 0.6 * scale;
      ctx.strokeStyle = fillCol;
      strokePath(ctx, s.samples, scale, endIdx);
      ctx.stroke();
    }

    // 3. Direction arrow for mudah / sedang
    if (!st.done) {
      const curStroke = prepared.strokes[st.strokeIndex];
      if (curStroke) {
        const targetPt = curStroke.samples[Math.min(st.progress, curStroke.samples.length - 1)];
        const showArrow =
          !curStroke.dot &&
          curStroke.samples.length > 2 &&
          (difficulty === 'mudah' || difficulty === 'sedang');
        if (showArrow) {
          const nextPt = curStroke.samples[Math.min(st.progress + 3, curStroke.samples.length - 1)];
          const angle = Math.atan2(nextPt.y - targetPt.y, nextPt.x - targetPt.x);
          const ax = (targetPt.x + Math.cos(angle) * trackW * 0.9) * scale;
          const ay = (targetPt.y + Math.sin(angle) * trackW * 0.9) * scale;
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(6, 0);
          ctx.lineTo(-4, -5);
          ctx.lineTo(-4, 5);
          ctx.closePath();
          ctx.fillStyle = '#1B2559';
          ctx.fill();
          ctx.restore();
        }
      }
    }

    ctx.restore();
  }, [prepared, trackW, player, difficulty]);

  const paintRef = useRef(paint);
  useEffect(() => {
    paintRef.current = paint;
    schedulerRef.current?.schedule();
  }, [paint]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const scheduler = createFrameScheduler(
      () => paintRef.current(),
      (cb) => window.requestAnimationFrame(cb),
      (id) => window.cancelAnimationFrame(id),
    );
    schedulerRef.current = scheduler;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const side = Math.max(1, Math.floor(Math.min(rect.width, rect.height)));
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(side * dpr);
      canvas.height = Math.round(side * dpr);
      scheduler.schedule();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => {
      ro.disconnect();
      scheduler.cancel();
      schedulerRef.current = null;
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
        completeTimerRef.current = null;
      }
    };
  }, []);

  const handleFinishCheck = (next: TraceState, strokeCompleted: boolean) => {
    if (strokeCompleted && !next.done) {
      audio.sfx('stroke-done');
    }
    if (next.done && !completedRef.current) {
      completedRef.current = true;
      setDoneUi(true);
      audio.sfx('correct');
      const delayMs = calmMotion ? 0 : Math.round(DUR.celebrate * 1000);
      completeTimerRef.current = window.setTimeout(() => {
        onComplete({
          attempts: 1 + next.rejectedStarts,
          firstTry: next.rejectedStarts === 0,
        });
      }, delayMs);
    }
  };

  const endPointer = (pointerId: number) => {
    if (activePointerRef.current !== pointerId) return;
    activePointerRef.current = null;
    stateRef.current = pointerUp(stateRef.current);
    syncDotUi(stateRef.current);
    schedulerRef.current?.schedule();
  };

  const handleReset = () => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    activePointerRef.current = null;
    completedRef.current = false;
    stateRef.current = {
      ...INITIAL_TRACE_STATE,
      rejectedStarts: stateRef.current.rejectedStarts,
    };
    setDoneUi(false);
    syncDotUi(stateRef.current);
    schedulerRef.current?.schedule();
  };

  const showStartDot = !doneUi && !dotUi.active && dotUi.point !== null;

  return (
    <div
      ref={wrapRef}
      className={styles.wrap}
      data-glyph-id={glyph.id}
      data-done={doneUi ? 'true' : 'false'}
    >
      <div className={styles.canvasBox}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          onPointerDown={(e) => {
            if (completedRef.current || activePointerRef.current !== null) return;
            activePointerRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            const downPts = movePoints(e.nativeEvent, e.currentTarget.getBoundingClientRect());
            const downPoint = downPts[downPts.length - 1];
            const res = pointerDown(
              stateRef.current,
              prepared,
              downPoint,
              tol,
            );
            stateRef.current = res.state;
            syncDotUi(res.state);
            schedulerRef.current?.schedule();
            handleFinishCheck(res.state, res.strokeCompleted);
          }}
          onPointerMove={(e) => {
            if (activePointerRef.current !== e.pointerId || completedRef.current) return;
            const rect = e.currentTarget.getBoundingClientRect();
            let state = stateRef.current;
            let completed = false;
            for (const p of movePoints(e.nativeEvent, rect)) {
              const res = pointerMove(state, prepared, p, tol);
              state = res.state;
              if (res.strokeCompleted) {
                completed = true;
                break;
              }
            }
            stateRef.current = state;
            if (completed) syncDotUi(state);
            schedulerRef.current?.schedule();
            handleFinishCheck(state, completed);
          }}
          onPointerUp={(e) => endPointer(e.pointerId)}
          onPointerCancel={(e) => endPointer(e.pointerId)}
          onLostPointerCapture={(e) => endPointer(e.pointerId)}
        />

        {showStartDot && dotUi.point && (
          <span
            className={`${styles.startDot} ${calmMotion ? styles.startDotCalm : ''}`}
            style={{
              left: `${dotUi.point.x}%`,
              top: `${dotUi.point.y}%`,
            }}
            aria-hidden="true"
          />
        )}
      </div>

      <BlockButton
        variant="white"
        size="nav"
        icon="replay"
        label={t('trace.again')}
        hideLabel
        onPress={handleReset}
        className={styles.againBtn}
      />
    </div>
  );
}
