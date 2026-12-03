import { buildReadRequest, parseResponse, checkCrc, silentIntervalMs } from '@necrobaud/codec';
import type { Parity, SerialConfig, Transport } from '../transport/types';

export type ScanEvent =
  | { type: 'trying'; config: SerialConfig; address: number }
  | { type: 'heard'; config: SerialConfig; bytes: number }
  | { type: 'confirmed'; config: SerialConfig; address: number }
  | { type: 'failed'; reason: string };

/** Reason of the `failed` event when every setting was tried without a confirmation. */
export const NO_DEVICE_REASON = 'no device answered at any known setting';

export interface ScanOptions {
  /** Spontaneous traffic window per setting. Default 300 ms. */
  listenMs?: number;
  /** Response timeout per request. Default 150 ms plus the silent interval. */
  responseTimeoutMs?: number;
  /** Stops the scan. A `failed` event with reason "cancelled" is emitted. */
  signal?: AbortSignal;
}

export const SCAN_BAUDS: readonly number[] = [9600, 19200, 4800, 2400, 1200, 38400, 57600, 115200];
export const SCAN_ADDRESSES: readonly number[] = [1, 2, 3, 10, 17, 247];

interface Framing {
  parity: Parity;
  stopBits: 1 | 2;
}

/** 8N1, 8E1, 8O1, 8N2 in scan order. */
const FRAMINGS: readonly Framing[] = [
  { parity: 'none', stopBits: 1 },
  { parity: 'even', stopBits: 1 },
  { parity: 'odd', stopBits: 1 },
  { parity: 'none', stopBits: 2 },
];

const DEFAULT_LISTEN_MS = 300;
const BASE_RESPONSE_TIMEOUT_MS = 150;
const REQUIRED_RESPONSES = 2;

/** All serial settings in scan order: baud first, then framing. */
export function scanConfigs(): SerialConfig[] {
  return SCAN_BAUDS.flatMap((baud) =>
    FRAMINGS.map((f): SerialConfig => ({ baud, dataBits: 8, ...f })),
  );
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true;
}

/** Collects bytes from a transport and lets the scanner wait for them. */
interface Inbox {
  bytes: number[];
  notify: (() => void) | undefined;
}

function concat(chunks: readonly number[]): Uint8Array {
  return Uint8Array.from(chunks);
}

/** Resolves when `done()` is true after new data, or when the time is up. */
function waitUntil(inbox: Inbox, ms: number, done: () => boolean): Promise<void> {
  if (done()) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const finish = (): void => {
      clearTimeout(timer);
      inbox.notify = undefined;
      resolve();
    };
    const timer = setTimeout(finish, Math.max(0, ms));
    inbox.notify = () => {
      if (done()) finish();
    };
  });
}

function sleep(inbox: Inbox, ms: number): Promise<void> {
  return waitUntil(inbox, ms, () => false);
}

function hasValidFrame(inbox: Inbox): boolean {
  return checkCrc(concat(inbox.bytes)).ok;
}

/** Sends one function 03 read of register 0 and reports whether a valid answer came back. */
async function probe(
  transport: Transport,
  inbox: Inbox,
  address: number,
  timeoutMs: number,
): Promise<{ valid: boolean; heard: number }> {
  const request = buildReadRequest({ address, fn: 3, start: 0, quantity: 1 });
  if (!request.ok) return { valid: false, heard: 0 };
  inbox.bytes = [];
  const sent = await transport.write(request.value);
  if (!sent.ok) return { valid: false, heard: 0 };
  await waitUntil(inbox, timeoutMs, () => hasValidFrame(inbox));
  const frame = concat(inbox.bytes);
  const parsed = parseResponse(frame, { fn: 3 });
  const valid = parsed.ok && parsed.value.address === address;
  return { valid, heard: frame.length };
}

/**
 * Looks for the serial settings and Modbus address of a device.
 * Yields progress events and stops at the first confirmation, leaving the transport
 * open at the confirmed settings. On any other end the transport is closed.
 * Requests are built only with the codec read builder, so the scan is read only.
 * Total: transport failures end the scan with a `failed` event, nothing is thrown.
 */
export async function* scan(
  transport: Transport,
  options: ScanOptions = {},
): AsyncGenerator<ScanEvent, void, undefined> {
  const listenMs = options.listenMs ?? DEFAULT_LISTEN_MS;
  const signal = options.signal;

  for (const config of scanConfigs()) {
    if (isAborted(signal)) {
      yield { type: 'failed', reason: 'cancelled' };
      return;
    }
    const opened = await transport.open(config);
    if (!opened.ok) {
      yield { type: 'failed', reason: `cannot open port: ${opened.error.kind}` };
      return;
    }
    const inbox: Inbox = { bytes: [], notify: undefined };
    const unsubscribe = transport.onData((chunk) => {
      for (const b of chunk) inbox.bytes.push(b);
      inbox.notify?.();
    });
    const silent = silentIntervalMs(config.baud);
    const timeoutMs =
      options.responseTimeoutMs ?? BASE_RESPONSE_TIMEOUT_MS + (silent.ok ? silent.value : 0);

    let confirmedAddress: number | undefined;
    try {
      await sleep(inbox, listenMs);
      if (inbox.bytes.length > 0) {
        yield { type: 'heard', config, bytes: inbox.bytes.length };
      }
      for (const address of SCAN_ADDRESSES) {
        let valid = 0;
        while (valid < REQUIRED_RESPONSES) {
          if (isAborted(signal)) break;
          yield { type: 'trying', config, address };
          const result = await probe(transport, inbox, address, timeoutMs);
          if (!result.valid) {
            if (result.heard > 0) yield { type: 'heard', config, bytes: result.heard };
            break;
          }
          valid += 1;
        }
        if (valid >= REQUIRED_RESPONSES) {
          confirmedAddress = address;
          break;
        }
      }
    } finally {
      unsubscribe();
    }

    if (confirmedAddress !== undefined) {
      yield { type: 'confirmed', config, address: confirmedAddress };
      return;
    }
    await transport.close();
  }
  yield { type: 'failed', reason: NO_DEVICE_REASON };
}
