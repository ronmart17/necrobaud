/** Board glyph layout. Pure data and functions, drawn by Board.tsx in an SVG viewBox. */

export const BOARD_WIDTH = 1000;
export const BOARD_HEIGHT = 600;

export interface Point {
  x: number;
  y: number;
}

export interface GlyphSlot extends Point {
  glyph: string;
}

const LETTERS: readonly string[] = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const DIGITS: readonly string[] = [...'0123456789'];

/** Spreads `count` slots evenly between `left` and `right`, on row `y`. */
function row(glyphs: readonly string[], left: number, right: number, y: number): GlyphSlot[] {
  const step = glyphs.length > 1 ? (right - left) / (glyphs.length - 1) : 0;
  return glyphs.map((glyph, i) => ({ glyph, x: left + step * i, y }));
}

export const GLYPH_SLOTS: readonly GlyphSlot[] = [
  { glyph: 'YES', x: 180, y: 90 },
  { glyph: 'NO', x: 820, y: 90 },
  ...row(LETTERS.slice(0, 13), 100, 900, 220),
  ...row(LETTERS.slice(13), 100, 900, 320),
  ...row(DIGITS, 150, 850, 420),
  { glyph: 'GOODBYE', x: 500, y: 520 },
];

export const BOARD_GLYPHS: readonly string[] = GLYPH_SLOTS.map((slot) => slot.glyph);

const SLOT_BY_GLYPH: ReadonlyMap<string, GlyphSlot> = new Map(
  GLYPH_SLOTS.map((slot) => [slot.glyph, slot]),
);

export function isBoardGlyph(glyph: string): boolean {
  return SLOT_BY_GLYPH.has(glyph);
}

/** Position of a glyph on the board, or undefined when the board has no such glyph. */
export function glyphPosition(glyph: string): Point | undefined {
  const slot = SLOT_BY_GLYPH.get(glyph);
  return slot === undefined ? undefined : { x: slot.x, y: slot.y };
}
