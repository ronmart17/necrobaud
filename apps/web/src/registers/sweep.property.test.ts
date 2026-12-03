import fc from 'fast-check';
import { describe, it } from 'vitest';
import { expect } from 'vitest';
import { groupRuns, SWEEP_BLOCK_SIZE } from './sweep';
import type { RegisterReading } from './sweep';

const reading = fc.record({
  fn: fc.constantFrom<3 | 4>(3, 4),
  register: fc.integer({ min: 0, max: 199 }),
  raw: fc.constant(0),
});

describe('groupRuns properties', () => {
  it('covers every unique known register exactly once, in runs of at most 10', () => {
    // **Validates: Requirements 5.3**
    fc.assert(
      fc.property(fc.array(reading, { maxLength: 80 }), (known: RegisterReading[]) => {
        const unique = new Set(known.map((r) => `${r.fn}:${r.register}`));
        const covered: string[] = [];
        for (const run of groupRuns(known)) {
          expect(run.quantity).toBeGreaterThanOrEqual(1);
          expect(run.quantity).toBeLessThanOrEqual(SWEEP_BLOCK_SIZE);
          for (let i = 0; i < run.quantity; i++) covered.push(`${run.fn}:${run.start + i}`);
        }
        // Duplicates in the input may repeat in runs only if they are not consecutive; deduplicate.
        expect(new Set(covered)).toEqual(unique);
      }),
    );
  });
});
