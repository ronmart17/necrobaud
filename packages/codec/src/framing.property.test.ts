import fc from 'fast-check';
import { describe, it } from 'vitest';
import { appendCrc } from './crc';
import { silentIntervalMs, splitFrames } from './framing';
import type { TimestampedByte } from './framing';

describe('splitFrames properties', () => {
  /** **Validates: Requirements 4.3** */
  it('splitting concatenated frames separated by long gaps returns the originals', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(1200, 2400, 4800, 9600, 19200, 38400, 115200),
        fc.array(fc.uint8Array({ minLength: 1, maxLength: 40 }), { minLength: 1, maxLength: 8 }),
        fc.array(fc.integer({ min: 1, max: 50 }), { minLength: 8, maxLength: 8 }),
        (baud, payloads, extraGaps) => {
          const interval = silentIntervalMs(baud);
          if (!interval.ok) return false;
          const charMs = 11000 / baud;
          const frames = payloads.map((p) => appendCrc(p));

          const stream: TimestampedByte[] = [];
          let t = 0;
          frames.forEach((frame, i) => {
            if (i > 0) t += interval.value + (extraGaps[i] ?? 1);
            frame.forEach((byte, j) => {
              if (j > 0) t += Math.min(charMs, interval.value);
              stream.push({ byte, t });
            });
          });

          const result = splitFrames(stream, baud);
          if (!result.ok || result.value.length !== frames.length) return false;
          return frames.every((f, i) => {
            const got = result.value[i];
            return got !== undefined && got.length === f.length && f.every((b, k) => got[k] === b);
          });
        },
      ),
      { numRuns: 500 },
    );
  });
});
