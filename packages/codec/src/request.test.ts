import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { buildReadRequest } from './request';
import type { ReadRequest } from './request';
import { WRITE_FUNCTIONS } from './functions';

// Deliberately bypasses the 1|2|3|4 type, as untyped callers could.
function build(address: number, fn: number, start: number, quantity: number) {
  return buildReadRequest({ address, fn, start, quantity } as unknown as ReadRequest);
}

describe('buildReadRequest examples', () => {
  it('builds slave 1, fn 03, start 0, quantity 10 with CRC C5 CD', () => {
    const r = build(1, 3, 0, 10);
    expect(r).toEqual({
      ok: true,
      value: new Uint8Array([0x01, 0x03, 0x00, 0x00, 0x00, 0x0a, 0xc5, 0xcd]),
    });
  });

  it('encodes start and quantity big-endian', () => {
    const r = build(17, 4, 0x1234, 0x0056);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(Array.from(r.value.slice(0, 6))).toEqual([17, 4, 0x12, 0x34, 0x00, 0x56]);
    }
  });

  it('accepts boundary values', () => {
    expect(build(247, 1, 65535, 2000).ok).toBe(true);
    expect(build(1, 3, 0, 125).ok).toBe(true);
  });

  it('rejects out-of-range address, start and quantity', () => {
    expect(build(0, 3, 0, 1)).toEqual({ ok: false, error: { kind: 'range', field: 'address', value: 0 } });
    expect(build(248, 3, 0, 1)).toEqual({ ok: false, error: { kind: 'range', field: 'address', value: 248 } });
    expect(build(1, 3, 65536, 1)).toEqual({ ok: false, error: { kind: 'range', field: 'start', value: 65536 } });
    expect(build(1, 3, -1, 1)).toEqual({ ok: false, error: { kind: 'range', field: 'start', value: -1 } });
    expect(build(1, 3, 0, 0)).toEqual({ ok: false, error: { kind: 'range', field: 'quantity', value: 0 } });
    expect(build(1, 3, 0, 126)).toEqual({ ok: false, error: { kind: 'range', field: 'quantity', value: 126 } });
    expect(build(1, 1, 0, 2001)).toEqual({ ok: false, error: { kind: 'range', field: 'quantity', value: 2001 } });
  });

  it('rejects non-integer and NaN values', () => {
    expect(build(1.5, 3, 0, 1).ok).toBe(false);
    expect(build(1, 3, Number.NaN, 1).ok).toBe(false);
  });

  it('rejects write and unknown function codes with forbidden_function', () => {
    for (const code of [...WRITE_FUNCTIONS, 0, 5, 7, 255, -1, Number.NaN]) {
      const r = build(1, code, 0, 1);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.kind).toBe('forbidden_function');
    }
  });
});

describe('buildReadRequest properties', () => {
  /** **Validates: Requirements 2.4** */
  it('never produces bytes with a write function code at index 1', () => {
    const anyNum = fc.oneof(
      fc.integer({ min: -1000, max: 70000 }),
      fc.double({ noNaN: false }),
      fc.constantFrom(...WRITE_FUNCTIONS),
    );
    fc.assert(
      fc.property(anyNum, anyNum, anyNum, anyNum, (address, fn, start, quantity) => {
        const r = build(address, fn, start, quantity);
        if (r.ok) {
          const code = r.value[1];
          expect([1, 2, 3, 4]).toContain(code);
          expect(WRITE_FUNCTIONS).not.toContain(code);
        }
      }),
    );
  });

  /** **Validates: Requirements 2.3, 2.4** */
  it('every write function code is rejected for any other valid arguments', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...WRITE_FUNCTIONS),
        fc.integer({ min: 1, max: 247 }),
        fc.integer({ min: 0, max: 65535 }),
        fc.integer({ min: 1, max: 125 }),
        (fn, address, start, quantity) => {
          const r = build(address, fn, start, quantity);
          expect(r).toEqual({ ok: false, error: { kind: 'forbidden_function', code: fn } });
        },
      ),
    );
  });
});
