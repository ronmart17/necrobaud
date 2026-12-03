import { describe, expect, it } from 'vitest';
import { silentIntervalMs, splitFrames } from './framing';

describe('silentIntervalMs', () => {
  it('computes 3.5 chars of 11 bits at 9600 baud', () => {
    const r = silentIntervalMs(9600);
    expect(r.ok && r.value).toBeCloseTo(4.0104, 3);
  });

  it('uses 19200 baud formula at the boundary', () => {
    const r = silentIntervalMs(19200);
    expect(r.ok && r.value).toBeCloseTo(2.0052, 3);
  });

  it('is fixed at 1.75 ms above 19200 baud', () => {
    expect(silentIntervalMs(38400)).toEqual({ ok: true, value: 1.75 });
  });

  it.each([0, -9600, NaN, Infinity])('rejects baud %s', (baud) => {
    const r = silentIntervalMs(baud);
    expect(r.ok).toBe(false);
  });
});

describe('splitFrames', () => {
  it('splits after a gap longer than the interval', () => {
    const r = splitFrames(
      [
        { byte: 1, t: 0 },
        { byte: 2, t: 1 },
        { byte: 3, t: 10 },
      ],
      9600,
    );
    expect(r).toEqual({ ok: true, value: [Uint8Array.of(1, 2), Uint8Array.of(3)] });
  });

  it('keeps bytes together when the gap equals the interval', () => {
    const r = splitFrames([{ byte: 1, t: 0 }, { byte: 2, t: 1.75 }], 38400);
    expect(r).toEqual({ ok: true, value: [Uint8Array.of(1, 2)] });
  });

  it('returns no frames for empty input', () => {
    expect(splitFrames([], 9600)).toEqual({ ok: true, value: [] });
  });

  it('returns a typed error for invalid baud', () => {
    expect(splitFrames([{ byte: 1, t: 0 }], 0).ok).toBe(false);
  });
});
