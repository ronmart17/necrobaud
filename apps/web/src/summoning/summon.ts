import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch } from 'react';
import { CRYPT_DEVICES } from '../crypt/devices';
import type { Action, FoundDevice, Mode } from '../board/state';
import { createVirtualTransport } from '../transport/virtual';
import { createWebSerialTransport } from '../transport/webSerial';
import type { SerialLike, SerialPortLike } from '../transport/webSerial';
import { getBrowserSerial } from '../transport/webSerial';
import type { Transport, TransportError } from '../transport/types';
import { scan } from './scanner';
import type { ScanEvent, ScanOptions } from './scanner';

export type TransportFactory = (mode: Mode, deviceId: string) => Transport | string;

/** Plain text for a transport error, shown to the user instead of throwing. */
export function describeTransportError(error: TransportError): string {
  switch (error.kind) {
    case 'cancelled':
      return 'No port was chosen, so nothing was summoned.';
    case 'unsupported':
      return 'This browser has no Web Serial. Use Crypt mode or desktop Chrome or Edge.';
    case 'not_open':
      return 'The port is not open.';
    case 'already_open':
      return 'The port is already open.';
    case 'io':
      return `Port error: ${error.message}`;
  }
}

/** Failure reasons from the scanner look like "cannot open port: cancelled". Maps them to text. */
export function describeFailure(reason: string): string {
  const prefix = 'cannot open port: ';
  if (!reason.startsWith(prefix)) return reason;
  const kind = reason.slice(prefix.length);
  switch (kind) {
    case 'cancelled':
    case 'unsupported':
    case 'not_open':
    case 'already_open':
      return describeTransportError({ kind });
    default:
      return `Port error: ${kind}`;
  }
}

/** Asks for the port once and hands the same port to every later open. */
export function createPortCachingSerial(base: SerialLike): SerialLike {
  let cached: SerialPortLike | undefined;
  return {
    async requestPort(): Promise<SerialPortLike> {
      cached ??= await base.requestPort();
      return cached;
    },
  };
}

/** Virtual device in Crypt mode, Web Serial in Hardware mode. A string is an error message. */
export const defaultTransportFactory: TransportFactory = (mode, deviceId) => {
  if (mode === 'hardware') {
    const serial = getBrowserSerial();
    if (serial === undefined) return describeTransportError({ kind: 'unsupported' });
    return createWebSerialTransport({ serial: createPortCachingSerial(serial) });
  }
  const device = CRYPT_DEVICES.find((d) => d.id === deviceId);
  if (device === undefined) return `Unknown virtual device: ${deviceId}`;
  return createVirtualTransport(device);
};

export interface RunSummonParams {
  transport: Transport;
  dispatch: Dispatch<Action>;
  signal?: AbortSignal | undefined;
  scanOptions?: ScanOptions;
  /**
   * Hook point for task 8.3. Called once when the scan confirms a device, with the transport
   * still open at the confirmed settings. The sweep and refresh loop start here.
   */
  onConfirmed?: (found: FoundDevice, transport: Transport) => void;
}

export interface SummonOutcome {
  confirmed: boolean;
  /** Text for the user when the scan did not end in a confirmation. */
  message?: string;
}

/**
 * Runs the scanner and dispatches every ScanEvent to the reducer.
 * Never throws: an unexpected error becomes a `failed` event and a message.
 * Read only: the scanner builds requests with the codec read builder.
 */
export async function runSummon(params: RunSummonParams): Promise<SummonOutcome> {
  const { transport, dispatch, signal, onConfirmed } = params;
  const options: ScanOptions = { ...params.scanOptions, ...(signal === undefined ? {} : { signal }) };
  let last: ScanEvent | undefined;
  try {
    for await (const event of scan(transport, options)) {
      last = event;
      dispatch({ type: 'scan', event });
      if (event.type === 'confirmed') {
        onConfirmed?.({ config: event.config, address: event.address }, transport);
      }
    }
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    dispatch({ type: 'scan', event: { type: 'failed', reason } });
    await transport.close();
    return { confirmed: false, message: reason };
  }
  if (last?.type === 'confirmed') return { confirmed: true };
  if (last?.type === 'failed') return { confirmed: false, message: describeFailure(last.reason) };
  return { confirmed: false };
}

export interface UseSummonOptions {
  mode: Mode;
  deviceId: string;
  dispatch: Dispatch<Action>;
  createTransport?: TransportFactory;
  scanOptions?: ScanOptions;
  onConfirmed?: (found: FoundDevice, transport: Transport) => void;
}

export interface UseSummon {
  summon: () => void;
  cancel: () => void;
  running: boolean;
  /** Text describing why the last scan did not find a device. Empty when there is nothing to report. */
  message: string;
}

export function useSummon(options: UseSummonOptions): UseSummon {
  const { mode, deviceId, dispatch, scanOptions, onConfirmed } = options;
  const createTransport = options.createTransport ?? defaultTransportFactory;
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const controller = useRef<AbortController | undefined>(undefined);
  const active = useRef<Transport | undefined>(undefined);
  const mounted = useRef(true);

  const cancel = useCallback((): void => {
    controller.current?.abort();
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
      const open = active.current;
      active.current = undefined;
      if (open !== undefined) void open.close();
    };
  }, []);

  const summon = useCallback((): void => {
    if (controller.current !== undefined) return;
    // Must start synchronously: Web Serial only allows the port prompt inside a click.
    const transport = createTransport(mode, deviceId);
    dispatch({ type: 'summon' });
    setMessage('');
    if (typeof transport === 'string') {
      dispatch({ type: 'scan', event: { type: 'failed', reason: transport } });
      setMessage(transport);
      return;
    }
    const abort = new AbortController();
    controller.current = abort;
    const previous = active.current;
    active.current = transport;
    if (previous !== undefined) void previous.close();
    setRunning(true);
    const guarded: Dispatch<Action> = (action) => {
      if (mounted.current) dispatch(action);
    };
    void runSummon({
      transport,
      dispatch: guarded,
      signal: abort.signal,
      ...(scanOptions === undefined ? {} : { scanOptions }),
      ...(onConfirmed === undefined ? {} : { onConfirmed }),
    }).then((outcome) => {
      controller.current = undefined;
      if (!outcome.confirmed && active.current === transport) active.current = undefined;
      if (!mounted.current) return;
      setRunning(false);
      setMessage(outcome.message ?? '');
    });
  }, [mode, deviceId, dispatch, createTransport, scanOptions, onConfirmed]);

  return { summon, cancel, running, message };
}
