import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import type { Action, FoundDevice } from '../board/state';
import { describeTransportError } from '../summoning/summon';
import type { Transport } from '../transport/types';
import { hypothesizeAll, recordSamples } from './hypotheses';
import type { RegisterSeries } from './hypotheses';
import { runRefreshLoop, sweep } from './sweep';
import type { RegisterReading, SweepError, SweepOptions, Wait } from './sweep';

export const NO_REGISTERS_MESSAGE = 'The device answered, but no registers responded.';

export interface InterrogationOptions {
  /** Time between refreshes. Default is the sweep module's 2000 ms. */
  intervalMs?: number;
  responseTimeoutMs?: number;
  wait?: Wait;
}

/** Plain text for a sweep error. Cancellation needs no message and gives an empty string. */
export function describeSweepError(error: SweepError): string {
  switch (error.kind) {
    case 'cancelled':
      return '';
    case 'transport':
      return describeTransportError(error.error);
    case 'request':
      return 'The register request could not be built.';
  }
}

/** Dispatches new readings, then the hypotheses guessed from the sample history. */
export function publishReadings(
  dispatch: Dispatch<Action>,
  history: readonly RegisterSeries[],
  readings: readonly RegisterReading[],
): RegisterSeries[] {
  const next = recordSamples(history, readings);
  dispatch({ type: 'registers', readings });
  dispatch({ type: 'hypotheses', items: hypothesizeAll(next) });
  return next;
}

/**
 * Sweeps the confirmed device, then refreshes the responding registers until the signal aborts.
 * Read only: both steps use the codec read builder with function codes 03 and 04.
 * Errors go to `onMessage` as plain text; cancellation is silent. Never throws.
 */
export async function runInterrogation(
  transport: Transport,
  found: FoundDevice,
  dispatch: Dispatch<Action>,
  signal: AbortSignal,
  options: InterrogationOptions = {},
  onMessage: (message: string) => void = () => undefined,
): Promise<void> {
  const target = { address: found.address, baud: found.config.baud };
  const sweepOptions: SweepOptions = {
    signal,
    ...(options.responseTimeoutMs === undefined ? {} : { responseTimeoutMs: options.responseTimeoutMs }),
  };
  try {
    const swept = await sweep(transport, target, sweepOptions);
    if (signal.aborted) return;
    if (!swept.ok) {
      onMessage(describeSweepError(swept.error));
      return;
    }
    if (swept.value.length === 0) {
      onMessage(NO_REGISTERS_MESSAGE);
      return;
    }
    let history = publishReadings(dispatch, [], swept.value);
    await runRefreshLoop(transport, target, swept.value, {
      ...sweepOptions,
      ...(options.intervalMs === undefined ? {} : { intervalMs: options.intervalMs }),
      ...(options.wait === undefined ? {} : { wait: options.wait }),
      signal,
      onUpdate: (update) => {
        if (signal.aborted) return;
        if (update.ok) history = publishReadings(dispatch, history, update.value);
        else onMessage(describeSweepError(update.error));
      },
    });
  } catch (e) {
    if (!signal.aborted) onMessage(e instanceof Error ? e.message : String(e));
  }
}

export interface UseInterrogation {
  /** Pass to `useSummon` as `onConfirmed`. */
  start: (found: FoundDevice, transport: Transport) => void;
  /** Stops the loop and closes its transport. Safe to call at any time. */
  stop: () => void;
  /** Text for the user when the loop ended on an error. */
  message: string;
}

export function useInterrogation(
  dispatch: Dispatch<Action>,
  options: InterrogationOptions = {},
): UseInterrogation {
  const [message, setMessage] = useState('');
  const current = useRef<{ abort: AbortController; transport: Transport } | undefined>(undefined);
  const mounted = useRef(true);
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stop = useCallback((): void => {
    const running = current.current;
    current.current = undefined;
    if (running === undefined) return;
    running.abort.abort();
    void running.transport.close();
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);

  const start = useCallback(
    (found: FoundDevice, transport: Transport): void => {
      stop();
      setMessage('');
      const abort = new AbortController();
      current.current = { abort, transport };
      void runInterrogation(
        transport,
        found,
        (action) => {
          if (mounted.current && !abort.signal.aborted) dispatchRef.current(action);
        },
        abort.signal,
        optionsRef.current,
        (text) => {
          if (mounted.current && !abort.signal.aborted) setMessage(text);
        },
      );
    },
    [stop],
  );

  return { start, stop, message };
}
