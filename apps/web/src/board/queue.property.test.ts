import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BOARD_GLYPHS, glyphPosition } from './layout';
import { glyphAtStep, nextStep } from './queue';
import { spellDiscovery } from './state';

const queue = fc.array(fc.constantFrom(...BOARD_GLYPHS), { minLength: 1, maxLength: 30 });

describe('glyph queue properties', () => {
  it('visits every glyph of a non-looping queue in order, then stops on the last', () => {
    // **Validates: Requirements 2.2**
    fc.assert(
      fc.property(queue, (q) => {
        const visited: (string | undefined)[] = [glyphAtStep(q, 0, false)];
        let step = 0;
        for (let next = nextStep(q, step, false); next !== undefined; next = nextStep(q, step, false)) {
          step = next;
          visited.push(glyphAtStep(q, step, false));
        }
        expect(visited).toEqual(q);
        expect(glyphAtStep(q, step + 100, false)).toBe(q[q.length - 1]);
      }),
    );
  });

  it('a looping queue never ends and always points at a queue glyph', () => {
    // **Validates: Requirements 2.1**
    fc.assert(
      fc.property(queue, fc.nat(1000), (q, step) => {
        expect(nextStep(q, step % q.length, true)).toBeDefined();
        expect(q).toContain(glyphAtStep(q, step, true));
      }),
    );
  });

  it('every glyph of a spelled discovery has a place on the board and the spelling ends on YES', () => {
    // **Validates: Requirements 1.1, 2.2**
    fc.assert(
      fc.property(
        fc.constantFrom(1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200),
        fc.constantFrom<'none' | 'even' | 'odd'>('none', 'even', 'odd'),
        fc.constantFrom<1 | 2>(1, 2),
        fc.integer({ min: 1, max: 247 }),
        (baud, parity, stopBits, address) => {
          const glyphs = spellDiscovery({ baud, dataBits: 8, parity, stopBits }, address);
          for (const glyph of glyphs) expect(glyphPosition(glyph)).toBeDefined();
          expect(glyphs[glyphs.length - 1]).toBe('YES');
        },
      ),
    );
  });
});
