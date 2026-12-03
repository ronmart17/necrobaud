import { err, ok } from './types';
import type { Result } from './types';

/** Bits per character on the wire: start + 8 data + parity/stop + stop. */
const BITS_PER_CHAR = 11;
const SILENT_CHARS = 3.5;
const FIXED_INTERVAL_BASE = 19200;
const FIXED_INTERVAL_MS = 1.75;

export interface TimestampedByte {
  byte: number;
  /** Arrival time in milliseconds. */
  t: number;
}

function isValidBaud(baud: number): boolean {
  return Number.isFinite(baud) && baud > 0;
}

/** Silent interval (3.5 characters) in ms. Fixed 1.75 ms above 19200 baud. */
export function silentIntervalMs(baud: number): Result<number> {
  if (!isValidBaud(baud)) return err({ kind: 'range', field: 'baud', value: baud });
  if (baud > FIXED_INTERVAL_BASE) return ok(FIXED_INTERVAL_MS);
  return ok((SILENT_CHARS * BITS_PER_CHAR * 1000) / baud);
}

/**
 * Split timestamped bytes into frames. A new frame starts after any gap
 * longer than the silent interval. Input is processed in the given order.
 */
export function splitFrames(
  bytes: readonly TimestampedByte[],
  baud: number,
): Result<Uint8Array[]> {
  const interval = silentIntervalMs(baud);
  if (!interval.ok) return interval;

  const frames: Uint8Array[] = [];
  let current: number[] = [];
  let last: number | undefined;

  for (const { byte, t } of bytes) {
    if (last !== undefined && t - last > interval.value && current.length > 0) {
      frames.push(Uint8Array.from(current));
      current = [];
    }
    current.push(byte & 0xff);
    last = t;
  }
  if (current.length > 0) frames.push(Uint8Array.from(current));
  return ok(frames);
}
