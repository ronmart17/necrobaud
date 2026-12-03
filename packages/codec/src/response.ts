import { checkCrc } from './crc';
import { exceptionName } from './exceptions';
import { isReadFunction } from './functions';
import type { ReadFunction } from './functions';
import { err, ok } from './types';
import type { Result } from './types';

/** What the caller knows about the request that this frame answers. */
export interface ExpectedResponse {
  fn?: ReadFunction | undefined;
  /** Requested quantity. Sets the boolean array length for functions 01 and 02. */
  quantity?: number | undefined;
}

export type ParsedResponse =
  | { kind: 'registers'; address: number; fn: 3 | 4; values: number[] }
  | { kind: 'bits'; address: number; fn: 1 | 2; values: boolean[] }
  | {
      kind: 'exception';
      address: number;
      fn: ReadFunction;
      code: number;
      name: string;
    };

const EXCEPTION_BIT = 0x80;
const EXCEPTION_BODY_LENGTH = 3;
const HEADER_LENGTH = 3;

function parseBits(
  address: number,
  fn: 1 | 2,
  body: Uint8Array,
  quantity: number | undefined,
): Result<ParsedResponse> {
  const byteCount = body[2] ?? 0;
  const actual = body.length;
  if (quantity !== undefined) {
    const neededBytes = Math.ceil(quantity / 8);
    if (byteCount !== neededBytes || actual !== HEADER_LENGTH + neededBytes) {
      return err({ kind: 'length', expected: HEADER_LENGTH + neededBytes, actual });
    }
  } else if (actual !== HEADER_LENGTH + byteCount) {
    return err({ kind: 'length', expected: HEADER_LENGTH + byteCount, actual });
  }
  const count = quantity ?? byteCount * 8;
  const values: boolean[] = [];
  for (let i = 0; i < count; i++) {
    const byte = body[HEADER_LENGTH + (i >> 3)] ?? 0;
    values.push(((byte >> (i & 7)) & 1) === 1);
  }
  return ok({ kind: 'bits', address, fn, values });
}

function parseRegisters(
  address: number,
  fn: 3 | 4,
  body: Uint8Array,
  quantity: number | undefined,
): Result<ParsedResponse> {
  const byteCount = body[2] ?? 0;
  const actual = body.length;
  const expectedCount = quantity !== undefined ? quantity * 2 : byteCount;
  if (
    byteCount % 2 !== 0 ||
    byteCount !== expectedCount ||
    actual !== HEADER_LENGTH + byteCount
  ) {
    return err({ kind: 'length', expected: HEADER_LENGTH + expectedCount, actual });
  }
  const values: number[] = [];
  for (let i = 0; i < byteCount; i += 2) {
    const hi = body[HEADER_LENGTH + i] ?? 0;
    const lo = body[HEADER_LENGTH + i + 1] ?? 0;
    values.push((hi << 8) | lo);
  }
  return ok({ kind: 'registers', address, fn, values });
}

/**
 * Parses one complete Modbus RTU response frame (CRC included).
 * Total: never throws. Errors: `truncated`, `crc`, `unexpected_function`, `length`.
 */
export function parseResponse(
  frame: Uint8Array,
  expected?: ExpectedResponse,
): Result<ParsedResponse> {
  const crc = checkCrc(frame);
  if (!crc.ok) return crc;
  const body = crc.value;
  if (body.length < 2) return err({ kind: 'truncated' });

  const address = body[0] ?? 0;
  const rawFn = body[1] ?? 0;
  const isException = (rawFn & EXCEPTION_BIT) !== 0;
  const baseFn = rawFn & ~EXCEPTION_BIT;

  if (!isReadFunction(baseFn) || (expected?.fn !== undefined && expected.fn !== baseFn)) {
    return err({ kind: 'unexpected_function', code: rawFn });
  }

  if (isException) {
    if (body.length !== EXCEPTION_BODY_LENGTH) {
      return err({ kind: 'length', expected: EXCEPTION_BODY_LENGTH, actual: body.length });
    }
    const code = body[2] ?? 0;
    return ok({ kind: 'exception', address, fn: baseFn, code, name: exceptionName(code) });
  }

  if (body.length < HEADER_LENGTH) return err({ kind: 'truncated' });

  const quantity = expected?.quantity;
  if (baseFn === 1 || baseFn === 2) return parseBits(address, baseFn, body, quantity);
  return parseRegisters(address, baseFn, body, quantity);
}
