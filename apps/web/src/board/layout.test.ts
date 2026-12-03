import { describe, expect, it } from 'vitest';
import { BOARD_GLYPHS, BOARD_HEIGHT, BOARD_WIDTH, glyphPosition, isBoardGlyph } from './layout';

describe('board layout', () => {
  it('has A-Z, 0-9, YES, NO and GOODBYE exactly once', () => {
    const expected = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 'YES', 'NO', 'GOODBYE'];
    expect([...BOARD_GLYPHS].sort()).toEqual(expected.sort());
  });

  it('places every glyph inside the board, at a distinct point', () => {
    const seen = new Set<string>();
    for (const glyph of BOARD_GLYPHS) {
      const p = glyphPosition(glyph);
      expect(p).toBeDefined();
      expect(p!.x).toBeGreaterThan(0);
      expect(p!.x).toBeLessThan(BOARD_WIDTH);
      expect(p!.y).toBeGreaterThan(0);
      expect(p!.y).toBeLessThan(BOARD_HEIGHT);
      seen.add(`${p!.x},${p!.y}`);
    }
    expect(seen.size).toBe(BOARD_GLYPHS.length);
  });

  it('returns undefined for unknown glyphs', () => {
    expect(glyphPosition('?')).toBeUndefined();
    expect(isBoardGlyph('?')).toBe(false);
    expect(isBoardGlyph('Q')).toBe(true);
  });
});
