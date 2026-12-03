import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { appendCrc, checkCrc } from './crc';

const payloadArb = fc.uint8Array({ minLength: 1, maxLength: 256 });

describe('crc properties', () => {
  // Feature: modbus-codec, Property: CRC round trip (Requirements 1.1, 1.2)
  it('checkCrc(appendCrc(p)) returns the payload', () => {
    fc.assert(
      fc.property(payloadArb, (payload) => {
        const result = checkCrc(appendCrc(payload));
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(Array.from(result.value)).toEqual(Array.from(payload));
        }
      }),
    );
  });

  // Feature: modbus-codec, Property: single bit flip fails CRC (Requirement 1.3)
  // **Validates: Requirements 1.3**
  it('flipping any single bit of a valid frame fails the CRC check', () => {
    fc.assert(
      fc.property(
        payloadArb,
        fc.nat(),
        fc.integer({ min: 0, max: 7 }),
        (payload, rawIndex, bit) => {
          const frame = appendCrc(payload);
          expect(checkCrc(frame).ok).toBe(true);

          const corrupted = Uint8Array.from(frame);
          const index = rawIndex % corrupted.length;
          corrupted[index] = (corrupted[index] ?? 0) ^ (1 << bit);

          expect(checkCrc(corrupted).ok).toBe(false);
        },
      ),
    );
  });
});
