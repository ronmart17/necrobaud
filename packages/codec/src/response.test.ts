import { describe, expect, it } from 'vitest';
import { appendCrc } from './crc';
import { exceptionName } from './exceptions';
import { parseResponse } from './response';

const frame = (...bytes: number[]): Uint8Array => appendCrc(Uint8Array.from(bytes));

describe('parseResponse registers (fn 03/04)', () => {
  it('parses a function 03 response', () => {
    const r = parseResponse(frame(1, 3, 4, 0x12, 0x34, 0xff, 0xfe));
    expect(r).toEqual({
      ok: true,
      value: { kind: 'registers', address: 1, fn: 3, values: [0x1234, 0xfffe] },
    });
  });

  it('parses a function 04 response with expected quantity', () => {
    const r = parseResponse(frame(17, 4, 2, 0, 5), { fn: 4, quantity: 1 });
    expect(r).toEqual({
      ok: true,
      value: { kind: 'registers', address: 17, fn: 4, values: [5] },
    });
  });

  it('rejects a byte count that does not match the frame length', () => {
    const r = parseResponse(frame(1, 3, 6, 0, 1, 0, 2));
    expect(r).toEqual({ ok: false, error: { kind: 'length', expected: 9, actual: 7 } });
  });

  it('rejects a quantity mismatch and an odd byte count', () => {
    expect(parseResponse(frame(1, 3, 2, 0, 1), { quantity: 2 }).ok).toBe(false);
    expect(parseResponse(frame(1, 3, 3, 0, 1, 2)).ok).toBe(false);
  });
});

describe('parseResponse bits (fn 01/02)', () => {
  it('uses the expected quantity as array length', () => {
    const r = parseResponse(frame(1, 1, 2, 0b00000101, 0b00000001), { fn: 1, quantity: 10 });
    expect(r).toEqual({
      ok: true,
      value: {
        kind: 'bits',
        address: 1,
        fn: 1,
        values: [true, false, true, false, false, false, false, false, true, false],
      },
    });
  });

  it('returns byteCount*8 bits when no quantity is given', () => {
    const r = parseResponse(frame(1, 2, 1, 0xff));
    expect(r.ok && r.value.kind === 'bits' && r.value.values.length).toBe(8);
  });

  it('rejects a wrong byte count for the expected quantity', () => {
    const r = parseResponse(frame(1, 1, 1, 0xff), { quantity: 10 });
    expect(r).toEqual({ ok: false, error: { kind: 'length', expected: 5, actual: 4 } });
  });
});

describe('parseResponse exceptions and errors', () => {
  it('parses an exception with its name', () => {
    const r = parseResponse(frame(1, 0x83, 0x02));
    expect(r).toEqual({
      ok: true,
      value: { kind: 'exception', address: 1, fn: 3, code: 2, name: 'Illegal data address' },
    });
  });

  it('names all standard codes and falls back for unknown ones', () => {
    expect(exceptionName(0x0b)).toBe('Gateway target failed to respond');
    expect(exceptionName(0x01)).toBe('Illegal function');
    expect(exceptionName(0x63)).toBe('Unknown exception');
    expect(exceptionName(-1)).toBe('Unknown exception');
  });

  it('rejects an exception frame of the wrong length', () => {
    expect(parseResponse(frame(1, 0x83, 2, 0)).ok).toBe(false);
  });

  it('reports crc errors', () => {
    const f = frame(1, 3, 2, 0, 1);
    f[f.length - 1] = (f[f.length - 1] ?? 0) ^ 0xff;
    const r = parseResponse(f);
    expect(!r.ok && r.error.kind).toBe('crc');
  });

  it('reports truncated frames', () => {
    expect(parseResponse(new Uint8Array(0))).toEqual({ ok: false, error: { kind: 'truncated' } });
    expect(parseResponse(frame(1))).toEqual({ ok: false, error: { kind: 'truncated' } });
    expect(parseResponse(frame(1, 3))).toEqual({ ok: false, error: { kind: 'truncated' } });
  });

  it('reports unexpected functions, including write codes', () => {
    expect(parseResponse(frame(1, 6, 0, 1))).toEqual({
      ok: false,
      error: { kind: 'unexpected_function', code: 6 },
    });
    expect(parseResponse(frame(1, 3, 2, 0, 1), { fn: 4 })).toEqual({
      ok: false,
      error: { kind: 'unexpected_function', code: 3 },
    });
  });
});
