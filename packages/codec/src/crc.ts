import { err, ok } from './types';
import type { Result } from './types';

const POLY = 0xa001;
const INIT = 0xffff;
const MIN_FRAME_LENGTH = 3;

/** CRC-16/MODBUS (reflected poly 0xA001, init 0xFFFF) of the given bytes. */
export function crc16(bytes: Uint8Array): number {
  let crc = INIT;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= (bytes[i] ?? 0) & 0xff;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ POLY : crc >>> 1;
    }
  }
  return crc & 0xffff;
}

/** Returns a new array: the input bytes followed by the CRC, low byte first. */
export function appendCrc(bytes: Uint8Array): Uint8Array {
  const crc = crc16(bytes);
  const out = new Uint8Array(bytes.length + 2);
  out.set(bytes, 0);
  out[bytes.length] = crc & 0xff;
  out[bytes.length + 1] = (crc >>> 8) & 0xff;
  return out;
}

/**
 * Validates the trailing CRC of a frame (low byte first).
 * On success returns the frame without its two CRC bytes.
 * Frames shorter than 3 bytes are `truncated`; a mismatch is a `crc` error
 * where `expected` is the computed CRC and `actual` is the one in the frame.
 */
export function checkCrc(frame: Uint8Array): Result<Uint8Array> {
  if (frame.length < MIN_FRAME_LENGTH) {
    return err({ kind: 'truncated' });
  }
  const body = frame.slice(0, frame.length - 2);
  const expected = crc16(body);
  const actual =
    ((frame[frame.length - 2] ?? 0) & 0xff) |
    (((frame[frame.length - 1] ?? 0) & 0xff) << 8);
  if (expected !== actual) {
    return err({ kind: 'crc', expected, actual });
  }
  return ok(body);
}
