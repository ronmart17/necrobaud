import { framingLabel } from './state';
import type { State } from './state';

/** Time the planchette spends on each glyph. */
export const GLYPH_MS = 250;

/**
 * Glyph the planchette points at on a given step.
 * A looping queue (scanning drift) wraps around; otherwise the planchette rests on the last glyph.
 * Returns undefined for an empty queue.
 */
export function glyphAtStep(queue: readonly string[], step: number, loop: boolean): string | undefined {
  if (queue.length === 0) return undefined;
  const safe = Math.max(0, Math.trunc(step));
  const index = loop ? safe % queue.length : Math.min(safe, queue.length - 1);
  return queue[index];
}

/** The step after `step`, or undefined when a non-looping queue has finished. */
export function nextStep(queue: readonly string[], step: number, loop: boolean): number | undefined {
  if (queue.length === 0) return undefined;
  if (loop) return (step + 1) % queue.length;
  return step + 1 < queue.length ? step + 1 : undefined;
}

/** Step on which a non-looping queue rests. */
export function finalStep(queue: readonly string[]): number {
  return Math.max(0, queue.length - 1);
}

/** Only the scanning drift between YES and NO repeats. */
export function isLooping(state: Pick<State, 'phase'>): boolean {
  return state.phase === 'scanning';
}

/** Plain-text form of what the planchette shows. Empty when there is nothing to say yet. */
export function resultText(state: Pick<State, 'phase' | 'found'>): string {
  switch (state.phase) {
    case 'idle':
      return '';
    case 'scanning':
      return 'The board is listening. Trying settings.';
    case 'found': {
      const found = state.found;
      if (found === undefined) return 'A device answered.';
      const { config, address } = found;
      return `The board says: baud ${config.baud}, framing ${framingLabel(config)}, MODBUS, address ${address}. YES.`;
    }
    case 'failed':
      return 'The board says: GOODBYE. No device answered.';
  }
}
