import { describe, expect, it } from 'vitest';
import { appendCrc, checkCrc, crc16 } from './crc';

const REQUEST = Uint8Array.from([0x01, 0x03, 0x00, 0x00, 0x00, 0x0a]);
const REQUEST_WITH_CRC = Uint8Array.from([0x01, 0x03, 0x00, 0x00, 0x00, 0x0a, 0xc5, 0xcd]);

describe('crc16', () => {
  it('matches the CRC-16/MODBUS check value for "123456789"', () => {
    const bytes = new TextEncoder().encode('123456789');
    expect(crc16(bytes)).toBe(0x4b37);
  });

  it('returns the init value 0xFFFF for empty input', () => {
    expect(crc16(new Uint8Array(0))).toBe(0xffff);
  });

  it('computes 0xCDC5 for slave 1, fn 03, start 0, qty 10', () => {
    expect(crc16(REQUEST)).toBe(0xcdc5);
  });
});

describe('appendCrc', () => {
  it('appends two bytes, low byte first', () => {
    const out = appendCrc(REQUEST);
    expect(out.length).toBe(REQUEST.length + 2);
    expect(Array.from(out)).toEqual(Array.from(REQUEST_WITH_CRC));
    expect(out[6]).toBe(0xc5);
    expect(out[7]).toBe(0xcd);
  });

  it('does not mutate its input', () => {
    const input = Uint8Array.from(REQUEST);
    appendCrc(input);
    expect(Array.from(input)).toEqual(Array.from(REQUEST));
  });
});

describe('checkCrc', () => {
  it('accepts a valid frame and returns it without the CRC', () => {
    const result = checkCrc(REQUEST_WITH_CRC);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Array.from(result.value)).toEqual(Array.from(REQUEST));
    }
  });

  it('accepts the output of appendCrc', () => {
    const result = checkCrc(appendCrc(Uint8Array.from([0x11, 0x04, 0x02, 0x12, 0x34])));
    expect(result.ok).toBe(true);
  });

  it('rejects a corrupted CRC with expected and actual values', () => {
    const bad = Uint8Array.from(REQUEST_WITH_CRC);
    bad[7] = 0xce;
    const result = checkCrc(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toEqual({ kind: 'crc', expected: 0xcdc5, actual: 0xcec5 });
    }
  });

  it('rejects a corrupted payload byte', () => {
    const bad = Uint8Array.from(REQUEST_WITH_CRC);
    bad[5] = 0x0b;
    const result = checkCrc(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('crc');
    }
  });

  it.each([0, 1, 2])('returns truncated for a %i-byte frame', (length) => {
    const result = checkCrc(new Uint8Array(length));
    expect(result).toEqual({ ok: false, error: { kind: 'truncated' } });
  });

  it('accepts a 3-byte frame with a valid CRC over one byte', () => {
    const result = checkCrc(appendCrc(Uint8Array.from([0x01])));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Array.from(result.value)).toEqual([0x01]);
    }
  });
});
