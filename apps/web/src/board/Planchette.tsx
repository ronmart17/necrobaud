import { useEffect, useState } from 'react';
import { glyphPosition } from './layout';
import { PALETTE } from './palette';
import { finalStep, glyphAtStep, GLYPH_MS, nextStep } from './queue';
import type { Phase } from './state';

const CANDLE = PALETTE.candle;
const INK = PALETTE.ink;
/** The candle colour is only 1.3:1 on parchment, so the outer ring uses ink (3:1 UI contrast). */
export const RING = PALETTE.ink;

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
function usePlanchetteStep(queue: readonly string[], loop: boolean, reduced: boolean): number {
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
  const loop = phase === 'scanning';
  const step = usePlanchetteStep(queue, loop, reduced);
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
      <circle r={44} fill="none" stroke={RING} strokeWidth={5} />
      <circle r={44} fill={CANDLE} fillOpacity={0.18} />
      <circle r={38} fill="none" stroke={CANDLE} strokeWidth={3} />
      <circle r={4} fill={INK} />
    </g>
  );
}
