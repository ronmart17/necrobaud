import { framingLabel } from './state';
import type { Phase, State } from './state';
import { scanConfigs } from '../summoning/scanner';
import type { SerialConfig } from '../transport/types';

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

/** Phases whose result is spelled by the planchette and shown as text only afterwards. */
export function isSpelledResult(phase: Phase): boolean {
  return phase === 'found' || phase === 'failed';
}

/** True once a non-looping queue rests on its last glyph. */
export function atFinalGlyph(queue: readonly string[], step: number, loop: boolean): boolean {
  return !loop && queue.length > 0 && step >= finalStep(queue);
}

/**
 * Text shown under the board. A spelled result (found, failed) stays empty until the
 * planchette has finished, so the text does not give the answer away early.
 */
export function visibleResultText(state: Pick<State, 'phase' | 'found'>, spellingDone: boolean): string {
  if (isSpelledResult(state.phase) && !spellingDone) return '';
  return resultText(state);
}

function configLabel(config: SerialConfig): string {
  return `${config.baud} baud ${framingLabel(config)}`;
}

/**
 * Short line about the attempt in progress, from the newest transcript entry.
 * Empty unless a scan is running.
 */
export function attemptText(state: Pick<State, 'phase' | 'log'>): string {
  if (state.phase !== 'scanning') return '';
  const latest = state.log[0];
  const first = scanConfigs()[0];
  if (latest === undefined || latest.config === undefined) {
    return first === undefined ? '' : `Listening at ${configLabel(first)}…`;
  }
  const label = configLabel(latest.config);
  switch (latest.outcome) {
    case 'trying':
      return latest.address === undefined
        ? `Listening at ${label}…`
        : `Asking address ${latest.address} at ${label}…`;
    case 'heard':
      return `Hearing something at ${label}…`;
    default:
      return `Listening at ${label}…`;
  }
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
