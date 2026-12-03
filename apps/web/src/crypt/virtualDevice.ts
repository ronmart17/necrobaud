import { appendCrc, checkCrc } from '@necrobaud/codec';
import type { DeviceDescriptor, RegisterSpec } from './descriptor';

const MAX_REGISTERS = 125;
const EXCEPTION_ILLEGAL_FUNCTION = 0x01;
const EXCEPTION_ILLEGAL_ADDRESS = 0x02;
const EXCEPTION_ILLEGAL_VALUE = 0x03;
const DRIFT_PERIOD_MS = 20_000;

/** Value of a register spec at a given time. Always an integer in 0..65535. */
export function specValue(spec: RegisterSpec, register: number, nowMs: number): number {
  if (typeof spec === 'number') return spec;
  const phase = (register * 1.7) % (2 * Math.PI);
  const wave = Math.sin((2 * Math.PI * nowMs) / DRIFT_PERIOD_MS + phase);
  return Math.min(0xffff, Math.max(0, Math.round(spec.base + spec.drift * wave)));
}

/** Value of a 32-bit counter at a given time. Non-decreasing in time, capped at 2^32 - 1. */
export function counterValue(base: number, perSecond: number, nowMs: number): number {
  const grown = base + Math.floor((Math.max(0, nowMs) / 1000) * perSecond);
  return Math.min(0xffffffff, grown);
}

function registerAt(
  device: DeviceDescriptor,
  fn: 3 | 4,
  register: number,
  nowMs: number,
): number | undefined {
  if (fn === 3) {
    const spec = device.holding[String(register)];
    return spec === undefined ? undefined : specValue(spec, register, nowMs);
  }
  const spec = device.input[String(register)];
  if (spec !== undefined) return specValue(spec, register, nowMs);
  for (const c of device.counters32) {
    if (register === c.start || register === c.start + 1) {
      const value = counterValue(c.base, c.perSecond, nowMs);
      return register === c.start ? (value >>> 16) & 0xffff : value & 0xffff;
    }
  }
  return undefined;
}

function exception(address: number, fn: number, code: number): Uint8Array {
  return appendCrc(new Uint8Array([address, fn | 0x80, code]));
}

/**
 * Answers one Modbus RTU request frame like the described device would.
 * Returns undefined when the device stays silent (bad CRC, other address).
 * The device is read-only: any function other than 01 to 04 gets exception 01.
 * Total: never throws.
 */
export function respond(
  device: DeviceDescriptor,
  frame: Uint8Array,
  nowMs: number,
): Uint8Array | undefined {
  const crc = checkCrc(frame);
  if (!crc.ok) return undefined;
  const body = crc.value;
  if (body.length < 2) return undefined;
  const address = body[0] ?? 0;
  const fn = body[1] ?? 0;
  if (address !== device.address) return undefined;

  if (fn < 1 || fn > 4) return exception(address, fn, EXCEPTION_ILLEGAL_FUNCTION);
  if (body.length !== 6) return undefined;

  const start = ((body[2] ?? 0) << 8) | (body[3] ?? 0);
  const quantity = ((body[4] ?? 0) << 8) | (body[5] ?? 0);

  // Functions 01 and 02: this device has no coils or discrete inputs.
  if (fn === 1 || fn === 2) {
    if (quantity < 1 || quantity > 2000) return exception(address, fn, EXCEPTION_ILLEGAL_VALUE);
    return exception(address, fn, EXCEPTION_ILLEGAL_ADDRESS);
  }

  if (quantity < 1 || quantity > MAX_REGISTERS) {
    return exception(address, fn, EXCEPTION_ILLEGAL_VALUE);
  }
  const readFn: 3 | 4 = fn === 3 ? 3 : 4;
  const out = new Uint8Array(3 + quantity * 2);
  out[0] = address;
  out[1] = fn;
  out[2] = quantity * 2;
  for (let i = 0; i < quantity; i++) {
    const register = start + i;
    const value = register > 0xffff ? undefined : registerAt(device, readFn, register, nowMs);
    if (value === undefined) return exception(address, fn, EXCEPTION_ILLEGAL_ADDRESS);
    out[3 + i * 2] = (value >>> 8) & 0xff;
    out[4 + i * 2] = value & 0xff;
  }
  return appendCrc(out);
}
