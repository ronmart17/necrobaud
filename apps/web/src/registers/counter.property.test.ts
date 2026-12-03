import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { combineWords, counterConfidence, hypothesizeCounter, isPlausibleStandalone } from './hypotheses';

/** Words that no single-register measurement rule accepts: below 100 or above 10000. */
const implausibleWord = fc.oneof(fc.integer({ min: 0, max: 99 }), fc.integer({ min: 10001, max: 65535 }));
const plausibleWord = fc.oneof(
  fc.integer({ min: 2000, max: 2600 }),
  fc.integer({ min: 4950, max: 5050 }),
  fc.integer({ min: 150, max: 900 }),
);

/** A non-decreasing, strictly growing series of 32-bit values split into [high, low] samples. */
const growingCounter = fc
  .tuple(
    fc.integer({ min: 0, max: 99 }),
    fc.integer({ min: 0, max: 60000 }),
    fc.array(fc.integer({ min: 0, max: 500 }), { minLength: 2, maxLength: 12 }),
  )
  .map(([high, low, steps]) => {
    const highs: number[] = [];
    const lows: number[] = [];
    let value = combineWords(high, low);
    for (const step of [0, ...steps]) {
      value += step;
      highs.push(Math.floor(value / 0x10000));
      lows.push(value % 0x10000);
    }
    return { highs, lows };
  })
  .filter(({ highs, lows }) => {
    const first = combineWords(highs[0] ?? 0, lows[0] ?? 0);
    const last = combineWords(highs[highs.length - 1] ?? 0, lows[lows.length - 1] ?? 0);
    return last > first && highs.every((h) => h < 100);
  });

describe('32-bit counter condition', () => {
  it('Property: a growing pair with an implausible high word is a counter', () => {
    fc.assert(
      fc.property(growingCounter, ({ highs, lows }) => {
        expect(counterConfidence(highs, lows)).not.toBe('none');
        expect(hypothesizeCounter(highs, lows)?.rule).toBe('counter-32bit');
      }),
    );
  });

  it('Property: a high word that fits a standalone rule is never a counter, even when growing', () => {
    fc.assert(
      fc.property(
        plausibleWord,
        fc.array(fc.integer({ min: 0, max: 50 }), { minLength: 2, maxLength: 10 }),
        fc.integer({ min: 0, max: 1000 }),
        (high, steps, low) => {
          const lows: number[] = [];
          let value = low;
          for (const s of steps) {
            value += s;
            lows.push(value);
          }
          const highs = lows.map(() => high);
          expect(isPlausibleStandalone(highs)).toBe(true);
          expect(counterConfidence(highs, lows)).toBe('none');
        },
      ),
    );
  });

  it('Property: a combined value that ever decreases is never a counter', () => {
    fc.assert(
      fc.property(
        fc.array(implausibleWord, { minLength: 2, maxLength: 8 }),
        fc.array(fc.integer({ min: 0, max: 65535 }), { minLength: 2, maxLength: 8 }),
        (highs, lows) => {
          const n = Math.min(highs.length, lows.length);
          let decreases = false;
          for (let i = 1; i < n; i++) {
            if (combineWords(highs[i] ?? 0, lows[i] ?? 0) < combineWords(highs[i - 1] ?? 0, lows[i - 1] ?? 0)) {
              decreases = true;
            }
          }
          fc.pre(decreases);
          expect(counterConfidence(highs, lows)).toBe('none');
        },
      ),
    );
  });
});
