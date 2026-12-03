import { useEffect, useRef, useState } from 'react';
import { Decorations } from './Decorations';
import { BOARD_HEIGHT, BOARD_WIDTH, GLYPH_SLOTS } from './layout';
import { PlanchetteAt, usePlanchetteStep, usePrefersReducedMotion } from './Planchette';
import { atFinalGlyph, attemptText, GLYPH_MS, isLooping, visibleResultText } from './queue';
import { PALETTE } from './palette';
import type { State } from './state';
import { DISPLAY, SERIF } from '../theme';

export { PALETTE };

/** The attempt line changes at most this often, so a screen reader is not flooded. */
export const ATTEMPT_THROTTLE_MS = 1500;

function fontSize(glyph: string): number {
  return glyph.length > 2 ? 34 : glyph.length === 1 ? 40 : 44;
}

/**
 * Key of the queue once the planchette has rested on its last glyph for one glyph time.
 * Compared against the current key, so a new queue is never "done" by leftover state.
 */
function useSpellingDone(queue: readonly string[], step: number, loop: boolean, reduced: boolean): boolean {
  const key = queue.join('|');
  const [doneKey, setDoneKey] = useState<string | undefined>(undefined);
  const atFinal = atFinalGlyph(queue, step, loop);
  useEffect(() => {
    if (reduced || !atFinal) return;
    const timer = window.setTimeout(() => setDoneKey(key), GLYPH_MS);
    return () => window.clearTimeout(timer);
  }, [key, atFinal, reduced]);
  if (loop || queue.length === 0) return false;
  return reduced || doneKey === key;
}

/** Shows `text` immediately when it clears, otherwise at most once per `ms`. */
export function useThrottledText(text: string, ms: number): string {
  const [shown, setShown] = useState(text);
  const lastChange = useRef(0);
  useEffect(() => {
    if (text === shown) return;
    const wait = text === '' ? 0 : Math.max(0, lastChange.current + ms - Date.now());
    const timer = window.setTimeout(() => {
      lastChange.current = Date.now();
      setShown(text);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [text, shown, ms]);
  return shown;
}

export interface BoardProps {
  state: Pick<State, 'phase' | 'found' | 'glyphQueue'> & Partial<Pick<State, 'log'>>;
  /** Overrides the system setting. For tests and previews. */
  reducedMotion?: boolean;
}

export function Board({ state, reducedMotion }: BoardProps) {
  const systemReduced = usePrefersReducedMotion();
  const reduced = reducedMotion ?? systemReduced;
  const loop = isLooping(state);
  const step = usePlanchetteStep(state.glyphQueue, loop, reduced);
  const done = useSpellingDone(state.glyphQueue, step, loop, reduced);
  const text = visibleResultText(state, done);
  const attempt = useThrottledText(attemptText({ phase: state.phase, log: state.log ?? [] }), ATTEMPT_THROTTLE_MS);
  return (
    <figure style={{ margin: 0 }}>
      <div className="nb-board">
      <svg
        viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
        role="img"
        aria-label="Spirit board with the letters A to Z, the digits 0 to 9, YES, NO and GOODBYE"
        style={{ width: '100%', maxWidth: 960, height: 'auto', display: 'block' }}
      >
        <rect width={BOARD_WIDTH} height={BOARD_HEIGHT} rx={28} fill="none" />
        <rect
          x={14}
          y={14}
          width={BOARD_WIDTH - 28}
          height={BOARD_HEIGHT - 28}
          rx={20}
          fill="none"
          stroke={PALETTE.ink}
          strokeWidth={3}
        />
        <Decorations />
        <g fill={PALETTE.ink} fontFamily={DISPLAY} textAnchor="middle" dominantBaseline="central">
          {GLYPH_SLOTS.map((slot) => (
            <text key={slot.glyph} x={slot.x} y={slot.y} fontSize={fontSize(slot.glyph)}>
              {slot.glyph}
            </text>
          ))}
        </g>
        <PlanchetteAt phase={state.phase} queue={state.glyphQueue} step={step} reduced={reduced} />
      </svg>
      </div>
      <p
        className="nb-attempt"
        aria-live="polite"
        style={{ color: PALETTE.parchment, fontFamily: SERIF, minHeight: '1.5em', margin: '12px 0 0' }}
      >
        {attempt}
      </p>
      <figcaption
        role="status"
        aria-live="polite"
        style={{ color: PALETTE.parchment, fontFamily: SERIF, minHeight: '1.5em', marginTop: 8 }}
      >
        {text}
      </figcaption>
    </figure>
  );
}
