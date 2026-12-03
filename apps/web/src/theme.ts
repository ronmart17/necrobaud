import { PALETTE } from './board/palette';

/**
 * Serif stack with lining numerals by default. Georgia is avoided on purpose: its figures are old-style.
 * Palatino Linotype, Book Antiqua and Times New Roman all draw lining figures.
 */
export const SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, "Times New Roman", Times, serif';
export const MONO = 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace';

/** Colours of the themed controls. Every text/background pair is listed in contrast.test.ts. */
export const CONTROLS = {
  /** Default button: dark plum with parchment label and a candlelit-brass border. */
  buttonBg: '#2a2030',
  buttonText: PALETTE.parchment,
  buttonBorder: '#b89f6e',
  buttonHoverBg: '#40304a',
  /** Disabled button: dimmer, but still readable. */
  disabledBg: '#1b1621',
  disabledText: '#a39880',
  disabledBorder: '#7a6e58',
  /** Primary (Summon) button. */
  primaryBg: PALETTE.candle,
  primaryText: PALETTE.ink,
  primaryHoverBg: '#f7bd62',
  primaryDisabledBg: '#4a3a22',
  primaryDisabledText: '#d9c7a1',
  /** Pressed state of the hex toggle. */
  pressedBg: '#5a3a14',
  pressedText: PALETTE.parchment,
  /** Text fields and selects. */
  fieldBg: PALETTE.parchment,
  fieldText: PALETTE.ink,
  fieldBorder: '#b89f6e',
  fieldPlaceholder: '#5a4636',
  fieldDisabledBg: '#3a3340',
  fieldDisabledText: '#c4b99f',
} as const;

/** Parchment gradient stops: lightest centre, darkest aged edge. Ink must read on all of them. */
export const PARCHMENT_STOPS = {
  light: '#e8d9b5',
  mid: PALETTE.parchment,
  edge: '#c4ae82',
} as const;

/** Candlelight around the board, as rgba. Worst case over the page background is GLOW_WORST. */
export const GLOW_RGBA = 'rgba(240, 164, 58, 0.3)';
/** Page background with the glow at full strength on top (0.3 candle over #0e0b14). */
export const GLOW_WORST = '#52391f';

export const MAX_WIDTH = 1040;

/**
 * Page theme. Lives in a string so tests can read it (Vitest cannot read ?raw CSS).
 * Motion is only allowed under `no-preference`, and switched off again for `reduce`.
 */
export const THEME_CSS = `
html { font-variant-numeric: lining-nums; }
body {
  font-family: ${SERIF};
  font-variant-numeric: lining-nums;
  color: ${PALETTE.parchment};
  background-color: ${PALETTE.background};
  background-image: radial-gradient(ellipse at 50% 35%, rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, 0.65) 100%);
  background-attachment: fixed;
  background-repeat: no-repeat;
}
* { font-variant-numeric: inherit; }
code, pre, .nb-mono { font-family: ${MONO}; font-variant-numeric: lining-nums tabular-nums; }
.nb-page { max-width: ${MAX_WIDTH}px; margin: 0 auto; padding: 24px 20px 48px; box-sizing: border-box; }
.nb-board {
  border-radius: 28px;
  box-shadow: 0 0 60px 12px ${GLOW_RGBA}, inset 0 0 40px rgba(90, 58, 20, 0.35);
  background:
    radial-gradient(ellipse at 30% 25%, ${PARCHMENT_STOPS.light} 0%, rgba(232, 217, 181, 0) 55%),
    radial-gradient(ellipse at 75% 80%, rgba(196, 174, 130, 0.7) 0%, rgba(196, 174, 130, 0) 50%),
    repeating-linear-gradient(97deg, rgba(110, 80, 40, 0.04) 0, rgba(110, 80, 40, 0.04) 2px, rgba(0, 0, 0, 0) 2px, rgba(0, 0, 0, 0) 7px),
    radial-gradient(ellipse at center, ${PARCHMENT_STOPS.mid} 40%, ${PARCHMENT_STOPS.edge} 100%);
}
button, input[type='text'], select {
  font: inherit;
  font-variant-numeric: lining-nums;
  border-radius: 6px;
}
button {
  background: ${CONTROLS.buttonBg};
  color: ${CONTROLS.buttonText};
  border: 2px solid ${CONTROLS.buttonBorder};
  padding: 6px 14px;
  cursor: pointer;
}
button:hover:not(:disabled) { background: ${CONTROLS.buttonHoverBg}; }
button[aria-pressed='true'] { background: ${CONTROLS.pressedBg}; color: ${CONTROLS.pressedText}; }
button:disabled {
  background: ${CONTROLS.disabledBg};
  color: ${CONTROLS.disabledText};
  border-color: ${CONTROLS.disabledBorder};
  cursor: not-allowed;
}
button.nb-primary {
  background: ${CONTROLS.primaryBg};
  color: ${CONTROLS.primaryText};
  border-color: ${CONTROLS.primaryBg};
  padding: 8px 22px;
  font-size: 1.05rem;
  font-weight: bold;
}
button.nb-primary:hover:not(:disabled) { background: ${CONTROLS.primaryHoverBg}; border-color: ${CONTROLS.primaryHoverBg}; }
button.nb-primary:disabled {
  background: ${CONTROLS.primaryDisabledBg};
  color: ${CONTROLS.primaryDisabledText};
  border-color: ${CONTROLS.disabledBorder};
}
input[type='text'], select {
  background: ${CONTROLS.fieldBg};
  color: ${CONTROLS.fieldText};
  border: 2px solid ${CONTROLS.fieldBorder};
  padding: 4px 8px;
}
input[type='text']::placeholder { color: ${CONTROLS.fieldPlaceholder}; opacity: 1; }
input[type='text']:hover:not(:disabled), select:hover:not(:disabled) { border-color: ${PALETTE.candle}; }
input[type='text']:disabled, select:disabled {
  background: ${CONTROLS.fieldDisabledBg};
  color: ${CONTROLS.fieldDisabledText};
  cursor: not-allowed;
}
input[type='radio'] { accent-color: ${PALETTE.candle}; }
@media (prefers-reduced-motion: no-preference) {
  button, input[type='text'], select { transition: background-color 150ms ease, border-color 150ms ease; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
}
@media (forced-colors: active) {
  button:disabled { color: GrayText; }
}
`;
