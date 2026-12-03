import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PALETTE } from './board/palette';
import { BODY, RING } from './board/Planchette';
import { CHANGED_BG } from './registers/RegisterTable';
import {
  CARD,
  CHANGED_FADE_START,
  CONTROLS as C,
  FOG_WORST,
  GLOW_WORST,
  LOGO_GLOW_WORST,
  PARCHMENT_STOPS,
  TABLE,
  TAGLINE_COLOR,
} from './theme';
import { AA_LARGE, AA_NORMAL, contrastRatio, parseHex } from './contrast';

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#fff')).toBeCloseTo(1, 5);
  });

  it('returns undefined for malformed colours instead of throwing', () => {
    expect(parseHex('red')).toBeUndefined();
    expect(contrastRatio('#12', '#ffffff')).toBeUndefined();
  });

  it('is symmetric and within 1..21', () => {
    const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0')}`);
    fc.assert(
      fc.property(hex, hex, (a, b) => {
        const ab = contrastRatio(a, b);
        expect(ab).toBeDefined();
        expect(ab).toBeCloseTo(contrastRatio(b, a) ?? -1, 9);
        expect(ab ?? 0).toBeGreaterThanOrEqual(1);
        expect(ab ?? 99).toBeLessThanOrEqual(21);
      }),
    );
  });
});

interface Pair {
  use: string;
  fg: string;
  bg: string;
  min: number;
}

const P = PALETTE;
/** Every text or UI colour pair used in apps/web/src (Requirement 6.3). */
const PAIRS: readonly Pair[] = [
  { use: 'body text, labels, notes, status line on page', fg: P.parchment, bg: P.background, min: AA_NORMAL },
  { use: 'heading and error text in candle on page', fg: P.candle, bg: P.background, min: AA_NORMAL },
  { use: 'board glyphs on parchment', fg: P.ink, bg: P.parchment, min: AA_NORMAL },
  { use: 'text inputs and selects', fg: P.ink, bg: P.parchment, min: AA_NORMAL },
  { use: 'Summon button label', fg: P.ink, bg: P.candle, min: AA_NORMAL },
  { use: 'changed row text', fg: P.parchment, bg: CHANGED_BG, min: AA_NORMAL },
  { use: 'changed raw value in candle', fg: P.candle, bg: CHANGED_BG, min: AA_NORMAL },
  { use: 'logo text in candle on page', fg: P.candle, bg: P.background, min: AA_NORMAL },
  { use: 'logo text in candle on page under the strongest flicker glow', fg: P.candle, bg: LOGO_GLOW_WORST, min: AA_LARGE },
  { use: 'tagline on page', fg: P.parchment, bg: P.background, min: AA_NORMAL },
  { use: 'tagline on page under two fog layers', fg: P.parchment, bg: FOG_WORST, min: AA_NORMAL },
  { use: 'muted tagline on page', fg: TAGLINE_COLOR, bg: P.background, min: AA_NORMAL },
  { use: 'muted tagline on page under two fog layers', fg: TAGLINE_COLOR, bg: FOG_WORST, min: AA_NORMAL },
  { use: 'muted tagline under the board glow', fg: TAGLINE_COLOR, bg: GLOW_WORST, min: AA_NORMAL },
  { use: 'footer text on page', fg: P.parchment, bg: P.background, min: AA_NORMAL },
  { use: 'footer text on page under two fog layers', fg: P.parchment, bg: FOG_WORST, min: AA_NORMAL },
  { use: 'headings in candle on page under two fog layers', fg: P.candle, bg: FOG_WORST, min: AA_NORMAL },
  { use: 'focus outline on page', fg: P.candle, bg: P.background, min: AA_LARGE },
  { use: 'board frame on parchment', fg: P.ink, bg: P.parchment, min: AA_LARGE },
  { use: 'planchette outline on board', fg: RING, bg: P.parchment, min: AA_LARGE },
  { use: 'planchette heart fill on board', fg: BODY, bg: P.parchment, min: AA_LARGE },
  { use: 'planchette window ring on heart fill', fg: P.candle, bg: BODY, min: AA_LARGE },
  { use: 'board decorations on parchment centre', fg: P.decor, bg: P.parchment, min: AA_LARGE },
  { use: 'board decorations on parchment light stop', fg: P.decor, bg: PARCHMENT_STOPS.light, min: AA_LARGE },
  { use: 'board decorations on aged parchment edge', fg: P.decor, bg: PARCHMENT_STOPS.edge, min: AA_LARGE },
  { use: 'card text on card background (worst case)', fg: P.parchment, bg: CARD.worst, min: AA_NORMAL },
  { use: 'card text on card background over the page', fg: P.parchment, bg: P.background, min: AA_NORMAL },
  { use: 'card heading text on heading band', fg: P.parchment, bg: CARD.headingBandWorst, min: AA_NORMAL },
  { use: 'card button label on card', fg: C.buttonText, bg: C.buttonBg, min: AA_NORMAL },
  { use: 'card button label, hover', fg: C.buttonText, bg: C.buttonHoverBg, min: AA_NORMAL },
  { use: 'card button label, disabled', fg: C.disabledText, bg: C.disabledBg, min: AA_NORMAL },
  { use: 'card hex toggle, pressed', fg: C.pressedText, bg: C.pressedBg, min: AA_NORMAL },
  { use: 'table header text', fg: TABLE.headerText, bg: TABLE.headerBg, min: AA_NORMAL },
  { use: 'zebra odd row text', fg: P.parchment, bg: TABLE.zebraOdd, min: AA_NORMAL },
  { use: 'zebra even row text', fg: P.parchment, bg: TABLE.zebraEven, min: AA_NORMAL },
  { use: 'edit error text on odd zebra row', fg: P.candle, bg: TABLE.zebraOdd, min: AA_NORMAL },
  { use: 'edit error text on even zebra row', fg: P.candle, bg: TABLE.zebraEven, min: AA_NORMAL },
  { use: 'changed row text at the start of the fade', fg: P.parchment, bg: CHANGED_FADE_START, min: AA_NORMAL },
  { use: 'changed raw value in candle at the start of the fade', fg: P.candle, bg: CHANGED_FADE_START, min: AA_NORMAL },
  { use: 'table input text', fg: C.fieldText, bg: C.fieldBg, min: AA_NORMAL },
  { use: 'table input placeholder', fg: C.fieldPlaceholder, bg: C.fieldBg, min: AA_NORMAL },
  { use: 'table header rule in candle on header', fg: P.candle, bg: TABLE.headerBg, min: AA_LARGE },
];

describe('dark theme contrast (Requirement 6.3)', () => {
  it.each(PAIRS)('$use meets its WCAG AA minimum', ({ fg, bg, min }) => {
    expect(contrastRatio(fg, bg) ?? 0).toBeGreaterThanOrEqual(min);
  });
});
