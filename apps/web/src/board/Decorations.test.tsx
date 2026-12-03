import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Board } from './Board';
import { DECOR_BOXES, INNER_BORDER } from './Decorations';
import { GLYPH_SLOTS } from './layout';
import { PALETTE } from './palette';

/** Generous planchette box: heart (-56..56, -48..54) plus its stroke. */
const PLANCHETTE = { left: 60, right: 60, up: 52, down: 58 };
/** Widest glyph (GOODBYE) is about 240 wide and 50 tall. */
const GLYPH_HALF = { x: 125, y: 28 };

function overlaps(
  a: { x0: number; y0: number; x1: number; y1: number },
  b: { x0: number; y0: number; x1: number; y1: number },
): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

describe('board decorations', () => {
  const html = renderToStaticMarkup(
    <Board state={{ phase: 'idle', found: undefined, glyphQueue: [] }} reducedMotion />,
  );

  it('draws an inner border, a sun, a moon and two corner ornaments, hidden from assistive technology', () => {
    expect(html).toContain('<g aria-hidden="true" data-decoration="true"');
    for (const part of ['inner-border', 'sun', 'moon']) {
      expect(html).toContain(`data-decor="${part}"`);
    }
    expect(html.match(/data-decor="ornament"/g)).toHaveLength(2);
    expect(html).toContain(`stroke="${PALETTE.decor}"`);
    expect(html.toLowerCase()).not.toContain('ouija');
  });

  it('keeps the sun at the top left and the moon at the top right', () => {
    const sun = DECOR_BOXES.find((b) => b.name === 'sun');
    const moon = DECOR_BOXES.find((b) => b.name === 'moon');
    expect(sun?.x1 ?? 1000).toBeLessThan(500);
    expect(moon?.x0 ?? 0).toBeGreaterThan(500);
    expect(sun?.y1 ?? 1000).toBeLessThan(300);
    expect(moon?.y1 ?? 1000).toBeLessThan(300);
  });

  it('does not overlap any glyph or any planchette position', () => {
    for (const box of DECOR_BOXES) {
      for (const s of GLYPH_SLOTS) {
        const glyph = { x0: s.x - GLYPH_HALF.x, y0: s.y - GLYPH_HALF.y, x1: s.x + GLYPH_HALF.x, y1: s.y + GLYPH_HALF.y };
        const heart = { x0: s.x - PLANCHETTE.left, y0: s.y - PLANCHETTE.up, x1: s.x + PLANCHETTE.right, y1: s.y + PLANCHETTE.down };
        // Glyph boxes use the real glyph width, so narrow ones are checked with the heart box only.
        expect(overlaps(box, heart), `${box.name} vs planchette at ${s.glyph}`).toBe(false);
        if (s.glyph === 'GOODBYE') expect(overlaps(box, glyph), `${box.name} vs GOODBYE`).toBe(false);
      }
    }
  });

  it('keeps the inner border inside the outer frame and below the lowest planchette edge', () => {
    expect(INNER_BORDER.x).toBeGreaterThan(14);
    expect(INNER_BORDER.y + INNER_BORDER.height).toBeLessThan(586);
    const lowest = Math.max(...GLYPH_SLOTS.map((s) => s.y)) + PLANCHETTE.down;
    expect(INNER_BORDER.y + INNER_BORDER.height).toBeGreaterThan(lowest);
    const leftmost = Math.min(...GLYPH_SLOTS.map((s) => s.x)) - PLANCHETTE.left;
    expect(INNER_BORDER.x).toBeLessThan(leftmost);
  });
});
