import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  acPowerConfidence,
  hypothesizeAll,
  lowerConfidence,
  scoreRank,
  type Confidence,
  type RegisterSeries,
} from './hypotheses';

const word = fc.integer({ min: 0, max: 65535 });
const samplesArb = fc.array(word, { minLength: 0, maxLength: 8 });

function ranked(c: Confidence | undefined): number {
  return scoreRank(c ?? 'none');
}

describe('holding register confidence', () => {
  /** **Validates: Requirements 4.1** */
  it('never raises confidence compared with the same samples on an input register', () => {
    fc.assert(
      fc.property(fc.array(samplesArb, { minLength: 1, maxLength: 4 }), (list) => {
        const mk = (fn: 3 | 4): RegisterSeries[] =>
          list.map((samples, i) => ({ fn, register: i * 3, samples }));
        const input = hypothesizeAll(mk(4));
        const holding = hypothesizeAll(mk(3));
        expect(holding.length).toBe(input.length);
        holding.forEach((h, i) => {
          const base = input[i]?.hypothesis;
          expect(h.hypothesis.kind).toBe('hypothesis');
          expect(ranked(h.hypothesis.confidence)).toBeLessThanOrEqual(ranked(base?.confidence));
        });
      }),
    );
  });

  it('lowers by exactly one level and keeps low', () => {
    fc.assert(
      fc.property(fc.constantFrom<Confidence>('low', 'medium', 'high'), (c) => {
        const lowered = lowerConfidence(c);
        expect(ranked(lowered)).toBe(Math.max(1, ranked(c) - 1));
      }),
    );
  });
});

describe('AC power rule', () => {
  /** **Validates: Requirements 4.1** */
  it('fires only with an in-range sample pair spreading more than 1%', () => {
    fc.assert(
      fc.property(samplesArb, (samples) => {
        const inRange = samples.filter((s) => s >= 100 && s <= 10000);
        const fluctuates =
          inRange.length >= 2 &&
          (Math.max(...inRange) - Math.min(...inRange)) / Math.max(...inRange) > 0.01;
        expect(acPowerConfidence(samples) !== 'none').toBe(fluctuates);
      }),
    );
  });
});
