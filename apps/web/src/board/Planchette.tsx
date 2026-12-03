import { useEffect, useState } from 'react';
import { glyphPosition } from './layout';
import { PALETTE } from './palette';
import { finalStep, glyphAtStep, GLYPH_MS, nextStep } from './queue';
import type { Phase } from './state';

const CANDLE = PALETTE.candle;
/** Heart fill. Dark wine gives at least 3:1 against parchment (candle is only 1.3:1). */
export const BODY = PALETTE.wine;
/** Heart outline, also at least 3:1 against parchment. */
export const RING = PALETTE.ink;
/** Radius of the round window centred on the current glyph. */
export const WINDOW_RADIUS = 28;
/** Heart outline centred on the origin plus a circular window; filled with evenodd so the window is transparent. */
export const PLANCHETTE_PATH =
  'M0 54 C-22 38 -56 14 -56 -14 C-56 -36 -40 -48 -25 -48 C-13 -48 -4 -42 0 -32 ' +
  'C4 -42 13 -48 25 -48 C40 -48 56 -36 56 -14 C56 14 22 38 0 54 Z ' +
  `M${WINDOW_RADIUS} 0 A${WINDOW_RADIUS} ${WINDOW_RADIUS} 0 1 0 ${-WINDOW_RADIUS} 0 ` +
  `A${WINDOW_RADIUS} ${WINDOW_RADIUS} 0 1 0 ${WINDOW_RADIUS} 0 Z`;

/** True when the user asks the system for less motion. Updates live. */
export function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent): void => setReduced(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Walks the queue one glyph per GLYPH_MS. Restarts when the queue content changes. */
export function usePlanchetteStep(queue: readonly string[], loop: boolean, reduced: boolean): number {
  const key = queue.join('|');
  const [step, setStep] = useState(0);
  useEffect(() => {
    setStep(0);
    if (reduced) return;
    let current = 0;
    const timer = window.setInterval(() => {
      const next = nextStep(queue, current, loop);
      if (next === undefined) {
        window.clearInterval(timer);
        return;
      }
      current = next;
      setStep(next);
    }, GLYPH_MS);
    return () => window.clearInterval(timer);
    // `key` stands for the queue content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loop, reduced]);
  return reduced ? finalStep(queue) : step;
}

export interface PlanchetteProps {
  phase: Phase;
  queue: readonly string[];
}

export function Planchette({ phase, queue }: PlanchetteProps) {
  const reduced = usePrefersReducedMotion();
  const step = usePlanchetteStep(queue, phase === 'scanning', reduced);
  return <PlanchetteAt phase={phase} queue={queue} step={step} reduced={reduced} />;
}

export interface PlanchetteAtProps extends PlanchetteProps {
  step: number;
  reduced: boolean;
}

/** Draws the planchette for a given step. The caller owns the timer. */
export function PlanchetteAt({ phase, queue, step, reduced }: PlanchetteAtProps) {
  const loop = phase === 'scanning';
  // With reduced motion the drift is skipped; only a final result is pointed at.
  if (reduced && loop) return null;
  const glyph = glyphAtStep(queue, step, loop);
  const point = glyph === undefined ? undefined : glyphPosition(glyph);
  if (point === undefined) return null;
  return (
    <g
      aria-hidden="true"
      style={{
        transform: `translate(${point.x}px, ${point.y}px)`,
        transition: reduced ? 'none' : `transform ${GLYPH_MS}ms ease-in-out`,
      }}
    >
      {/* Heart body with a round window cut out (evenodd), so the glyph shows through. */}
      <path d={PLANCHETTE_PATH} fillRule="evenodd" fill={BODY} stroke={RING} strokeWidth={4} strokeLinejoin="round" />
      <circle r={WINDOW_RADIUS} fill="none" stroke={CANDLE} strokeWidth={3} />
    </g>
  );
}
