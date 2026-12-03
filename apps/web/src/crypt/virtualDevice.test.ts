import { buildReadRequest, parseResponse } from '@necrobaud/codec';
import type { ReadFunction } from '@necrobaud/codec';
import { describe, expect, it } from 'vitest';
import { parseDescriptor } from './descriptor';
import { CRYPT_DEVICES } from './devices';
import { counterValue, respond } from './virtualDevice';

function device(id: string) {
  const d = CRYPT_DEVICES.find((x) => x.id === id);
  if (d === undefined) throw new Error(`missing ${id}`);
  return d;
}

function ask(id: string, fn: ReadFunction, start: number, quantity: number, nowMs = 0) {
  const d = device(id);
  const req = buildReadRequest({ address: d.address, fn, start, quantity });
  if (!req.ok) throw new Error('bad request');
  const reply = respond(d, req.value, nowMs);
  if (reply === undefined) return undefined;
  const parsed = parseResponse(reply, { fn, quantity });
  if (!parsed.ok) throw new Error('bad reply');
  return parsed.value;
}

describe('descriptors', () => {
  it('ships the three devices with the documented settings', () => {
    expect(CRYPT_DEVICES.map((d) => [d.id, d.serial.baud, d.serial.parity, d.serial.stopBits, d.address])).toEqual([
      ['possessed-inverter', 9600, 'even', 1, 17],
      ['haunted-meter', 19200, 'none', 1, 1],
      ['silent-drive', 9600, 'none', 2, 3],
    ]);
  });

  it('rejects malformed descriptors without throwing', () => {
    expect(parseDescriptor(null).ok).toBe(false);
    expect(parseDescriptor({ id: 'x', name: 'x', address: 0 }).ok).toBe(false);
  });
});

describe('virtualDevice', () => {
  it('serves holding and input registers', () => {
    const holding = ask('possessed-inverter', 3, 0, 2);
    expect(holding).toMatchObject({ kind: 'registers', values: [1, 300] });
    const input = ask('possessed-inverter', 4, 0, 4);
    expect(input?.kind).toBe('registers');
  });

  it('replies exception 02 for unmapped registers', () => {
    expect(ask('possessed-inverter', 3, 100, 1)).toMatchObject({ kind: 'exception', code: 2 });
    expect(ask('possessed-inverter', 4, 3, 2)).toMatchObject({ kind: 'registers' });
    expect(ask('possessed-inverter', 4, 3, 3)).toMatchObject({ kind: 'exception', code: 2 });
  });

  it('has no holding registers on the silent drive', () => {
    expect(ask('silent-drive', 3, 0, 1)).toMatchObject({ kind: 'exception', code: 2 });
    expect(ask('silent-drive', 4, 0, 1)?.kind).toBe('registers');
  });

  it('answers functions 01 and 02 with exception 02', () => {
    expect(ask('haunted-meter', 1, 0, 8)).toMatchObject({ kind: 'exception', code: 2 });
    expect(ask('haunted-meter', 2, 0, 8)).toMatchObject({ kind: 'exception', code: 2 });
  });

  it('exposes growing 32-bit counters, high word first', () => {
    const early = ask('haunted-meter', 4, 10, 2, 0);
    const late = ask('haunted-meter', 4, 10, 2, 100_000);
    if (early?.kind !== 'registers' || late?.kind !== 'registers') throw new Error('no data');
    const word = (v: number[]) => ((v[0] ?? 0) * 65536 + (v[1] ?? 0)) >>> 0;
    expect(word(early.values)).toBe(1234567);
    expect(word(late.values)).toBe(counterValue(1234567, 3, 100_000));
    expect(word(late.values)).toBeGreaterThan(word(early.values));
  });

  it('drifts slightly over time', () => {
    const a = ask('possessed-inverter', 4, 0, 1, 0);
    const b = ask('possessed-inverter', 4, 0, 1, 5000);
    if (a?.kind !== 'registers' || b?.kind !== 'registers') throw new Error('no data');
    const [x, y] = [a.values[0] ?? 0, b.values[0] ?? 0];
    expect(x).not.toBe(y);
    expect(Math.abs(x - y)).toBeLessThanOrEqual(30);
  });

  it('stays silent for another address or a bad CRC', () => {
    const d = device('possessed-inverter');
    const other = buildReadRequest({ address: 18, fn: 3, start: 0, quantity: 1 });
    if (!other.ok) throw new Error('bad request');
    expect(respond(d, other.value, 0)).toBeUndefined();
    const good = buildReadRequest({ address: 17, fn: 3, start: 0, quantity: 1 });
    if (!good.ok) throw new Error('bad request');
    const bad = good.value.slice();
    bad[2] = (bad[2] ?? 0) ^ 1;
    expect(respond(d, bad, 0)).toBeUndefined();
  });
});
