import { err, ok } from './types';
import type { Result } from './types';

/** AB CD: high word first. CD AB: low word first. */
export type WordOrder = 'ABCD' | 'CDAB';

function isRegister(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 0xffff;
}

function checkRegister(value: number): Result<number> {
  return isRegister(value) ? ok(value) : err({ kind: 'range', field: 'register', value });
}

function checkPair(registers: readonly number[]): Result<readonly [number, number]> {
  if (registers.length !== 2) {
    return err({ kind: 'length', expected: 2, actual: registers.length });
  }
  const first = registers[0] as number;
  const second = registers[1] as number;
  const a = checkRegister(first);
  if (!a.ok) return a;
  const b = checkRegister(second);
  if (!b.ok) return b;
  return ok([first, second] as const);
}

function pairToBytes(registers: readonly number[], order: WordOrder): Result<DataView> {
  const pair = checkPair(registers);
  if (!pair.ok) return pair;
  const [first, second] = pair.value;
  const high = order === 'ABCD' ? first : second;
  const low = order === 'ABCD' ? second : first;
  const view = new DataView(new ArrayBuffer(4));
  view.setUint16(0, high, false);
  view.setUint16(2, low, false);
  return ok(view);
}

export function decodeUint16(register: number): Result<number> {
  return checkRegister(register);
}

export function decodeInt16(register: number): Result<number> {
  const r = checkRegister(register);
  if (!r.ok) return r;
  return ok(r.value >= 0x8000 ? r.value - 0x10000 : r.value);
}

export function decodeUint32(registers: readonly number[], order: WordOrder): Result<number> {
  const view = pairToBytes(registers, order);
  return view.ok ? ok(view.value.getUint32(0, false)) : view;
}

export function decodeInt32(registers: readonly number[], order: WordOrder): Result<number> {
  const view = pairToBytes(registers, order);
  return view.ok ? ok(view.value.getInt32(0, false)) : view;
}

export function decodeFloat32(registers: readonly number[], order: WordOrder): Result<number> {
  const view = pairToBytes(registers, order);
  return view.ok ? ok(view.value.getFloat32(0, false)) : view;
}

/** Encodes a uint32 as two registers in the given word order. */
export function encodeUint32(value: number, order: WordOrder): Result<readonly [number, number]> {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    return err({ kind: 'range', field: 'register', value });
  }
  const high = Math.floor(value / 0x10000);
  const low = value % 0x10000;
  return ok(order === 'ABCD' ? ([high, low] as const) : ([low, high] as const));
}
