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
  pointerUp,
  prepareGlyph,
  toleranceForLevel,
  traceSegment,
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
  readonly writingGuide?: 'latin' | 'hijaiyah';
  readonly onComplete: (info: { readonly attempts: number; readonly firstTry: boolean }) => void;
}

const TRACK_COL = '#CFE7F8';
const GUIDE_COL = '#4FA9E0';
const OUTLINE = '#1B2559';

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

const AUTO_DEMO_DELAY_MS = 400;
const IDLE_REPLAY_MS = 4000;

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
  writingGuide,
  onComplete,
}: TracingCanvasProps) {
  const audio = useAudio();
  const t = useT();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prepared = useMemo(() => prepareGlyph(glyph), [glyph]);
  const tol = toleranceForLevel(difficulty, thickLines);
  // Drawn width is independent of the (invisible) hit tolerance, or letters turn into blobs.
  const trackW = writingGuide ? (thickLines ? 13 : 11) : Math.min(10, Math.max(6, tol * 0.75));

  const stateRef = useRef<TraceState>(INITIAL_TRACE_STATE);
  const activePointerRef = useRef<number | null>(null);
  const lastPointRef = useRef<Point | null>(null);
  const demoFrame = useRef<number | null>(null);
  const demoRef = useRef<TraceState | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const startDemoRef = useRef<() => void>(() => {});
  const [showDemo, setShowDemo] = useState(false);
  const schedulerRef = useRef<FrameScheduler | null>(null);
  const completedRef = useRef(false);
  const completeTimerRef = useRef<number | null>(null);
  const [doneUi, setDoneUi] = useState(false);
  const [dotUi, setDotUi] = useState<{
    readonly point: Point | null;
    readonly active: boolean;
  }>(() => ({
    point: getTargetPoint(prepared, INITIAL_TRACE_STATE),
    active: false,
  }));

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
    const st = demoRef.current ?? stateRef.current;
    const demo = demoRef.current !== null;
    const fillCol = st.done ? '#1F9E5C' : player === 2 ? '#E8458B' : '#0A8FD6';

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    if (writingGuide === 'latin') {
      for (const y of [14, 50, 86]) {
        ctx.strokeStyle = y === 86 ? '#D590A9' : '#86BFDF';
        ctx.lineWidth = Math.max(1, scale * 0.5);
        ctx.setLineDash(y === 50 ? [4 * scale, 3 * scale] : []);
        ctx.beginPath();
        ctx.moveTo(5 * scale, y * scale);
        ctx.lineTo(95 * scale, y * scale);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    if (writingGuide) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = (trackW + 1.8) * scale;
      ctx.strokeStyle = OUTLINE;
      ctx.fillStyle = OUTLINE;
      for (const s of prepared.strokes) {
        if (s.dot) {
          ctx.beginPath();
          ctx.arc(s.samples[0].x * scale, s.samples[0].y * scale, 4.8 * scale, 0, Math.PI * 2);
          ctx.fill();
        } else {
          strokePath(ctx, s.samples, scale);
          ctx.stroke();
        }
      }
    }

    for (let i = 0; i < prepared.strokes.length; i++) {
      const s = prepared.strokes[i];
      if (s.dot) {
        const pt = s.samples[0];
        const dotRadius = writingGuide ? 3.9 : Math.min(trackW * 0.5, 5);
        ctx.beginPath();
        ctx.arc(pt.x * scale, pt.y * scale, dotRadius * scale, 0, Math.PI * 2);
        ctx.fillStyle =
          i < st.strokeIndex || st.done
            ? demo
              ? '#0779BA'
              : fillCol
            : writingGuide
              ? '#FFFFFF'
              : TRACK_COL;
        ctx.fill();
        if (!writingGuide) {
          ctx.lineWidth = Math.max(1.5, 0.8 * scale);
          ctx.strokeStyle = GUIDE_COL;
          ctx.stroke();
        }
        continue;
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = trackW * scale;
      ctx.strokeStyle = writingGuide ? '#FFFFFF' : TRACK_COL;
      ctx.setLineDash([]);
      strokePath(ctx, s.samples, scale);
      ctx.stroke();

      ctx.lineWidth = Math.max(1.5, (writingGuide ? 0.65 : 1.2) * scale);
      ctx.strokeStyle = writingGuide ? '#566B8B' : GUIDE_COL;
      ctx.setLineDash(writingGuide ? [0.1, 3.3 * scale] : [6, 6]);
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
      ctx.lineWidth = (writingGuide ? trackW - 1 : trackW * 0.6) * scale;
      ctx.strokeStyle = demo ? '#0779BA' : fillCol;
      strokePath(ctx, s.samples, scale, endIdx);
      ctx.stroke();
    }

    if (demo && calmMotion) {
      ctx.font = `bold ${4 * scale}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      prepared.strokes.forEach(({ samples }, index) => {
        const { x, y } = samples[Math.min(9, samples.length - 1)];
        ctx.beginPath();
        ctx.arc(x * scale, y * scale, 2.8 * scale, 0, Math.PI * 2);
        ctx.fillStyle = OUTLINE;
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(index + 1), x * scale, y * scale);
      });
    } else if (writingGuide && (demo || st.active)) {
      const tip = getTargetPoint(prepared, st);
      if (tip) {
        ctx.beginPath();
        ctx.arc(tip.x * scale, tip.y * scale, 2.4 * scale, 0, Math.PI * 2);
        ctx.fillStyle = OUTLINE;
        ctx.fill();
        ctx.lineWidth = Math.max(1, scale * 0.45);
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
    } else if (!writingGuide && !st.done) {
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
  }, [prepared, trackW, player, difficulty, writingGuide, calmMotion]);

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
      if (demoFrame.current !== null) window.cancelAnimationFrame(demoFrame.current);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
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
      clearIdle();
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
    lastPointRef.current = null;
    stateRef.current = pointerUp(stateRef.current);
    syncDotUi(stateRef.current);
    schedulerRef.current?.schedule();
    scheduleIdle();
  };

  const stopDemo = () => {
    if (demoFrame.current !== null) window.cancelAnimationFrame(demoFrame.current);
    demoFrame.current = null;
    demoRef.current = null;
    setShowDemo(false);
    schedulerRef.current?.schedule();
    scheduleIdle();
  };

  const clearIdle = () => {
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = null;
  };

  // No response for IDLE_REPLAY_MS: show the example stroke again.
  const scheduleIdle = () => {
    clearIdle();
    if (!writingGuide || completedRef.current) return;
    idleTimerRef.current = window.setTimeout(() => {
      if (activePointerRef.current === null && !demoRef.current) startDemoRef.current();
    }, IDLE_REPLAY_MS);
  };

  const toggleDemo = () => {
    if (demoRef.current) {
      stopDemo();
      return;
    }
    startDemo();
  };

  const startDemo = () => {
    if (completedRef.current || demoRef.current) return;
    clearIdle();
    if (activePointerRef.current !== null) endPointer(activePointerRef.current);
    demoRef.current = INITIAL_TRACE_STATE;
    setShowDemo(true);
    schedulerRef.current?.schedule();
    if (calmMotion) {
      scheduleIdle();
      return;
    }

    let index = 0;
    let startedAt = performance.now();
    const tick = (now: number) => {
      const stroke = prepared.strokes[index];
      const elapsed = now - startedAt;
      if (!stroke) {
        if (elapsed >= 450) {
          stopDemo();
          return;
        }
      } else {
        const last = stroke.samples.length - 1;
        let progress = Math.min(last, Math.floor(elapsed / 9));
        if (elapsed >= last * 9 + 220) {
          index += 1;
          startedAt = now;
          progress = 0;
        }
        demoRef.current = {
          ...INITIAL_TRACE_STATE,
          strokeIndex: index,
          progress,
        };
      }
      paintRef.current();
      demoFrame.current = window.requestAnimationFrame(tick);
    };
    demoFrame.current = window.requestAnimationFrame(tick);
  };

  const handleReset = () => {
    stopDemo();
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    activePointerRef.current = null;
    lastPointRef.current = null;
    completedRef.current = false;
    stateRef.current = {
      ...INITIAL_TRACE_STATE,
      rejectedStarts: stateRef.current.rejectedStarts,
    };
    setDoneUi(false);
    syncDotUi(stateRef.current);
    schedulerRef.current?.schedule();
  };

  const advancePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      activePointerRef.current !== e.pointerId ||
      completedRef.current ||
      !stateRef.current.active
    )
      return;
    let state = stateRef.current;
    let completed = false;
    for (const p of movePoints(e.nativeEvent, e.currentTarget.getBoundingClientRect())) {
      const result = traceSegment(state, prepared, lastPointRef.current ?? p, p, tol);
      lastPointRef.current = p;
      state = result.state;
      if (result.strokeCompleted) {
        completed = true;
        break;
      }
    }
    if (state === stateRef.current) return;
    stateRef.current = state;
    if (completed) syncDotUi(state);
    schedulerRef.current?.schedule();
    handleFinishCheck(state, completed);
  };

  useEffect(() => {
    startDemoRef.current = startDemo;
  });

  // Auto-show the example stroke at the start of every new letter.
  useEffect(() => {
    if (!writingGuide) return;
    const id = window.setTimeout(() => startDemoRef.current(), AUTO_DEMO_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [prepared, writingGuide]);

  const showStartDot = !showDemo && !doneUi && !dotUi.active && dotUi.point !== null;

  return (
    <div className={styles.activity}>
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
              if (e.button !== 0 || completedRef.current || activePointerRef.current !== null)
                return;
              if (demoRef.current) stopDemo();
              clearIdle();
              activePointerRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              const downPts = movePoints(e.nativeEvent, e.currentTarget.getBoundingClientRect());
              const downPoint = downPts[downPts.length - 1];
              lastPointRef.current = downPoint;
              const res = pointerDown(stateRef.current, prepared, downPoint, tol);
              stateRef.current = res.state;
              syncDotUi(res.state);
              schedulerRef.current?.schedule();
              handleFinishCheck(res.state, res.strokeCompleted);
            }}
            onPointerMove={advancePointer}
            onPointerUp={(e) => {
              advancePointer(e);
              endPointer(e.pointerId);
            }}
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

        {!writingGuide && (
          <BlockButton
            variant="white"
            size="nav"
            icon="replay"
            label={t('trace.again')}
            hideLabel
            onPress={handleReset}
            className={styles.againBtn}
          />
        )}
      </div>
      {writingGuide && (
        <div className={styles.actions}>
          <BlockButton
            variant="white"
            size="nav"
            icon="hand-point"
            label={t('trace.demo')}
            ariaPressed={showDemo}
            disabled={doneUi}
            onPress={toggleDemo}
            className={styles.demoBtn}
          />
          <BlockButton
            variant="white"
            size="nav"
            icon="replay"
            label={t('trace.again')}
            hideLabel
            onPress={handleReset}
          />
        </div>
      )}
    </div>
  );
}
