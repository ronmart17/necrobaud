import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  decodeFloat32,
  decodeInt16,
  decodeInt32,
  decodeUint16,
  decodeUint32,
  encodeUint32,
} from './values';
import type { WordOrder } from './values';

describe('single register decoding', () => {
  it('decodes uint16 and int16', () => {
    expect(decodeUint16(0xffff)).toEqual({ ok: true, value: 65535 });
    expect(decodeInt16(0xffff)).toEqual({ ok: true, value: -1 });
    expect(decodeInt16(0x8000)).toEqual({ ok: true, value: -32768 });
    expect(decodeInt16(0x7fff)).toEqual({ ok: true, value: 32767 });
  });

  it('rejects out-of-range registers', () => {
    expect(decodeUint16(65536)).toEqual({ ok: false, error: { kind: 'range', field: 'register', value: 65536 } });
    expect(decodeInt16(-1).ok).toBe(false);
    expect(decodeInt16(1.5).ok).toBe(false);
    expect(decodeUint16(Number.NaN).ok).toBe(false);
  });
});

describe('register pair decoding', () => {
  it('decodes uint32 in both word orders', () => {
    expect(decodeUint32([0x0001, 0x0002], 'ABCD')).toEqual({ ok: true, value: 0x00010002 });
    expect(decodeUint32([0x0001, 0x0002], 'CDAB')).toEqual({ ok: true, value: 0x00020001 });
  });

  it('decodes int32 in both word orders', () => {
    expect(decodeInt32([0xffff, 0xfffe], 'ABCD')).toEqual({ ok: true, value: -2 });
    expect(decodeInt32([0xfffe, 0xffff], 'CDAB')).toEqual({ ok: true, value: -2 });
  });

  it('decodes float32 in both word orders', () => {
    expect(decodeFloat32([0x3fc0, 0x0000], 'ABCD')).toEqual({ ok: true, value: 1.5 });
    expect(decodeFloat32([0x0000, 0x3fc0], 'CDAB')).toEqual({ ok: true, value: 1.5 });
  });

  it('returns a length error for the wrong register count', () => {
    expect(decodeUint32([1], 'ABCD')).toEqual({ ok: false, error: { kind: 'length', expected: 2, actual: 1 } });
    expect(decodeInt32([1, 2, 3], 'CDAB').ok).toBe(false);
    expect(decodeFloat32([], 'ABCD').ok).toBe(false);
  });

  it('returns a range error for invalid register values', () => {
    expect(decodeUint32([0x10000, 0], 'ABCD')).toEqual({ ok: false, error: { kind: 'range', field: 'register', value: 0x10000 } });
    expect(decodeFloat32([0, -1], 'CDAB').ok).toBe(false);
  });

  it('encodes uint32 and rejects out-of-range values', () => {
    expect(encodeUint32(0x00010002, 'ABCD')).toEqual({ ok: true, value: [1, 2] });
    expect(encodeUint32(0x00010002, 'CDAB')).toEqual({ ok: true, value: [2, 1] });
    expect(encodeUint32(2 ** 32, 'ABCD').ok).toBe(false);
    expect(encodeUint32(-1, 'ABCD').ok).toBe(false);
  });
});

describe('uint32 round trip', () => {
  /** **Validates: Requirements 5.2** */
  it('encode then decode returns the original value in both word orders', () => {
    const orders: WordOrder[] = ['ABCD', 'CDAB'];
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.constantFrom(...orders), (value, order) => {
        const encoded = encodeUint32(value, order);
        if (!encoded.ok) return false;
        const decoded = decodeUint32(encoded.value, order);
        return decoded.ok && decoded.value === value;
      }),
    );
  });
});
