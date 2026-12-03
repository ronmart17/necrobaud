import fc from 'fast-check';
import { describe, it } from 'vitest';
import { appendCrc } from './crc';
import { parseResponse } from './response';

describe('parseResponse properties', () => {
  /** **Validates: Requirements 3.5** */
  it('never throws for arbitrary bytes', () => {
    fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 300 }),
        fc.option(fc.constantFrom<1 | 2 | 3 | 4>(1, 2, 3, 4), { nil: undefined }),
        fc.option(fc.integer({ min: -10, max: 3000 }), { nil: undefined }),
        (bytes, fn, quantity) => {
          const a = parseResponse(bytes);
          const b = parseResponse(appendCrc(bytes), { fn, quantity });
          return typeof a.ok === 'boolean' && typeof b.ok === 'boolean';
        },
      ),
      { numRuns: 1000 },
    );
  });
});
