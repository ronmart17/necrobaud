import type { Result } from '@necrobaud/codec';
import { err, ok } from '@necrobaud/codec';
import type { SerialConfig } from '../transport/types';

/** A register value: a constant, or a base value with a bounded oscillation. */
export type RegisterSpec = number | { base: number; drift: number };

/** A 32-bit counter in two adjacent input registers (high word first) that only grows. */
export interface Counter32Spec {
  start: number;
  base: number;
  perSecond: number;
}

export interface DeviceDescriptor {
  id: string;
  name: string;
  serial: SerialConfig;
  address: number;
  holding: Readonly<Record<string, RegisterSpec>>;
  input: Readonly<Record<string, RegisterSpec>>;
  counters32: readonly Counter32Spec[];
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

function parseSpec(v: unknown): RegisterSpec | undefined {
  if (isInt(v, 0, 0xffff)) return v;
  if (isObj(v) && isInt(v['base'], 0, 0xffff) && isInt(v['drift'], 0, 0xffff)) {
    return { base: v['base'], drift: v['drift'] };
  }
  return undefined;
}

function parseRegisterMap(v: unknown): Record<string, RegisterSpec> | undefined {
  if (v === undefined) return {};
  if (!isObj(v)) return undefined;
  const out: Record<string, RegisterSpec> = {};
  for (const [key, raw] of Object.entries(v)) {
    const spec = parseSpec(raw);
    if (!/^\d+$/.test(key) || !isInt(Number(key), 0, 0xffff) || spec === undefined) {
      return undefined;
    }
    out[key] = spec;
  }
  return out;
}

function parseCounters(v: unknown): Counter32Spec[] | undefined {
  if (v === undefined) return [];
  if (!Array.isArray(v)) return undefined;
  const out: Counter32Spec[] = [];
  for (const raw of v as unknown[]) {
    if (
      !isObj(raw) ||
      !isInt(raw['start'], 0, 0xfffe) ||
      !isInt(raw['base'], 0, 0xffffffff) ||
      !isInt(raw['perSecond'], 0, 0xffff)
    ) {
      return undefined;
    }
    out.push({ start: raw['start'], base: raw['base'], perSecond: raw['perSecond'] });
  }
  return out;
}

function parseSerial(v: unknown): SerialConfig | undefined {
  if (!isObj(v)) return undefined;
  const { baud, dataBits, parity, stopBits } = v;
  if (
    !isInt(baud, 1, 1_000_000) ||
    (dataBits !== 7 && dataBits !== 8) ||
    (parity !== 'none' && parity !== 'even' && parity !== 'odd') ||
    (stopBits !== 1 && stopBits !== 2)
  ) {
    return undefined;
  }
  return { baud, dataBits, parity, stopBits };
}

/** Validates untrusted JSON as a device descriptor. Total: never throws. */
export function parseDescriptor(raw: unknown): Result<DeviceDescriptor, string> {
  if (!isObj(raw)) return err('descriptor must be an object');
  const { id, name, address } = raw;
  if (typeof id !== 'string' || id === '') return err('id must be a non-empty string');
  if (typeof name !== 'string') return err('name must be a string');
  if (!isInt(address, 1, 247)) return err('address must be an integer from 1 to 247');
  const serial = parseSerial(raw['serial']);
  if (serial === undefined) return err('invalid serial settings');
  const holding = parseRegisterMap(raw['holding']);
  if (holding === undefined) return err('invalid holding registers');
  const input = parseRegisterMap(raw['input']);
  if (input === undefined) return err('invalid input registers');
  const counters32 = parseCounters(raw['counters32']);
  if (counters32 === undefined) return err('invalid counters32');
  return ok({ id, name, serial, address, holding, input, counters32 });
}

/** True when two serial configurations are identical. */
export function sameSerial(a: SerialConfig, b: SerialConfig): boolean {
  return (
    a.baud === b.baud &&
    a.dataBits === b.dataBits &&
    a.parity === b.parity &&
    a.stopBits === b.stopBits
  );
}
