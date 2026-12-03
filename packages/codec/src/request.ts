import { appendCrc } from './crc';
import { isReadFunction } from './functions';
import type { ReadFunction } from './functions';
import { err, ok } from './types';
import type { Result } from './types';

export interface ReadRequest {
  address: number;
  fn: ReadFunction;
  start: number;
  quantity: number;
}

const MAX_REGISTERS = 125;
const MAX_BITS = 2000;

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

/**
 * Builds a Modbus RTU read request (function 01, 02, 03 or 04) with CRC.
 * Never throws. Any other function code is rejected with `forbidden_function`.
 */
export function buildReadRequest(req: ReadRequest): Result<Uint8Array> {
  const { address, fn, start, quantity } = req;
  const code: number = fn;

  if (!isReadFunction(code)) {
    return err({ kind: 'forbidden_function', code });
  }
  if (!inRange(address, 1, 247)) {
    return err({ kind: 'range', field: 'address', value: address });
  }
  if (!inRange(start, 0, 0xffff)) {
    return err({ kind: 'range', field: 'start', value: start });
  }
  const maxQuantity = code === 1 || code === 2 ? MAX_BITS : MAX_REGISTERS;
  if (!inRange(quantity, 1, maxQuantity)) {
    return err({ kind: 'range', field: 'quantity', value: quantity });
  }

  const body = new Uint8Array([
    address,
    code,
    (start >>> 8) & 0xff,
    start & 0xff,
    (quantity >>> 8) & 0xff,
    quantity & 0xff,
  ]);
  return ok(appendCrc(body));
}
