import { PALETTE } from './board/palette';

/**
 * Serif stack with lining numerals by default. Georgia is avoided on purpose: its figures are old-style.
 * Palatino Linotype, Book Antiqua and Times New Roman all draw lining figures.
 */
export const SERIF = '"EB Garamond", "Palatino Linotype", "Book Antiqua", Palatino, "Times New Roman", Times, serif';
/** Headings, wordmark and board letters. Cinzel capitals have no old-style figures. */
export const DISPLAY = 'Cinzel, "Palatino Linotype", "Book Antiqua", Palatino, "Times New Roman", Times, serif';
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

/** Candle-tinted background with parchment text keeps AA contrast on the dark theme. */
export const CHANGED_BG = '#3a2a10';
/** Start colour of the soft fade into CHANGED_BG when motion is allowed. */
export const CHANGED_FADE_START = '#4a3414';

/**
 * Dark cards. The card is a translucent dark plum over the page. CARD_WORST is the colour when the
 * page behind it is at its lightest (two fog layers), so text is checked against the worst case.
 */
export const CARD = {
  bg: 'rgba(20, 15, 28, 0.78)',
  worst: '#1a1522',
  border: 'rgba(217, 199, 161, 0.28)',
  /** Heading band: parchment at 10% over the worst card colour. */
  headingBand: 'rgba(217, 199, 161, 0.1)',
  headingBandWorst: '#2d272f',
} as const;

/** Register table surfaces. All opaque, so text contrast is exact. */
export const TABLE = {
  zebraOdd: '#1d1826',
  zebraEven: '#2a2336',
  headerBg: '#3a2f48',
  headerText: PALETTE.parchment,
  rule: 'rgba(217, 199, 161, 0.2)',
} as const;

export const TAGLINE = 'Speak with machines whose makers are gone';
/** Slightly muted parchment for the tagline. Checked in contrast.test.ts on the page and under fog. */
export const TAGLINE_COLOR = '#c4b38d';
export const FOOTER_TEXT = 'Built with Kiro for Kiroween 2026';

/** Smallest touch target in px (WCAG 2.5.5 and common mobile guidance). */
export const TOUCH_TARGET = 44;
/** Narrow screens, and any coarse pointer, get touch-sized controls. */
export const NARROW_QUERY = '(max-width: 600px), (pointer: coarse)';

/**
 * Page background with two fog layers at their maximum alpha (0.08 each) of a light violet-grey
 * (#a096b4) on top. Text on the page must stay AA over this colour.
 */
export const FOG_WORST = '#25212e';
/** Wordmark text over the strongest point of the flicker glow. */
export const LOGO_GLOW_WORST = GLOW_WORST;

/**
 * Page theme. Lives in a string so tests can read it (Vitest cannot read ?raw CSS).
 * Motion is only allowed under `no-preference`, and switched off again for `reduce`.
 */
export const THEME_CSS = `
html { font-variant-numeric: lining-nums; }
body {
  position: relative;
  font-family: ${SERIF};
  font-variant-numeric: lining-nums;
  color: ${PALETTE.parchment};
  background-color: ${PALETTE.background};
  background-image: radial-gradient(ellipse at 50% 35%, rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, 0.65) 100%);
  background-attachment: fixed;
  background-repeat: no-repeat;
}
body, button, input, select, textarea { font-feature-settings: "lnum" 1; }
* { font-variant-numeric: inherit; }
h1, h2, h3, h4, legend, caption, th { font-family: ${DISPLAY}; font-feature-settings: "lnum" 1; letter-spacing: 0.04em; }
h2, h3 { color: ${PALETTE.candle}; font-weight: 500; }
body::before, body::after {
  content: '';
  position: fixed;
  inset: -10% -10%;
  z-index: -1;
  pointer-events: none;
}
body::before {
  background:
    radial-gradient(ellipse 40% 30% at 20% 30%, rgba(160, 150, 180, 0.08), rgba(160, 150, 180, 0) 70%),
    radial-gradient(ellipse 35% 25% at 75% 65%, rgba(160, 150, 180, 0.06), rgba(160, 150, 180, 0) 70%);
}
body::after {
  background:
    radial-gradient(ellipse 45% 30% at 60% 20%, rgba(160, 150, 180, 0.07), rgba(160, 150, 180, 0) 70%),
    radial-gradient(ellipse 30% 25% at 30% 80%, rgba(160, 150, 180, 0.08), rgba(160, 150, 180, 0) 70%);
}
.nb-page { position: relative; z-index: 1; }
.nb-header { text-align: center; }
.nb-logo { display: flex; align-items: center; justify-content: center; gap: 12px; margin: 0; }
.nb-logo-text {
  font-family: ${DISPLAY};
  font-weight: 700;
  font-size: clamp(2rem, 8vw, 3.25rem);
  letter-spacing: 0.12em;
  color: ${PALETTE.candle};
  text-shadow: 0 0 14px rgba(240, 164, 58, 0.45);
}
.nb-flame { width: 1.1em; height: auto; font-size: clamp(2rem, 8vw, 3.25rem); flex: none; }
.nb-tagline {
  display: block;
  margin: 4px auto 16px;
  max-width: 100%;
  text-align: center;
  font-family: ${SERIF};
  font-style: italic;
  font-size: 1.15rem;
  line-height: 1.4;
  color: ${TAGLINE_COLOR};
  white-space: normal;
  text-wrap: balance;
}
.nb-footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid rgba(217, 199, 161, 0.25); text-align: center; color: ${PALETTE.parchment}; }
.nb-page { overflow-wrap: anywhere; }
pre { max-width: 100%; overflow-x: auto; }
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
.nb-card {
  --nb-pad: 16px;
  margin: 16px 0;
  padding: 0 var(--nb-pad) var(--nb-pad);
  background: ${CARD.bg};
  border: 1px solid ${CARD.border};
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  color: ${PALETTE.parchment};
}
.nb-card > h2 {
  margin: 0 calc(var(--nb-pad) * -1) 12px;
  padding: 10px var(--nb-pad);
  color: ${PALETTE.parchment};
  background: ${CARD.headingBand};
  border-bottom: 1px solid ${CARD.border};
  border-radius: 11px 11px 0 0;
  font-size: 1.25rem;
}
.nb-table-scroll { max-width: 100%; overflow: auto; max-height: 70vh; }
.nb-table { border-collapse: collapse; width: 100%; min-width: 640px; }
.nb-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: ${TABLE.headerBg};
  color: ${TABLE.headerText};
  border-bottom: 2px solid ${PALETTE.candle};
  white-space: nowrap;
}
.nb-table td { border-bottom: 1px solid ${TABLE.rule}; vertical-align: top; }
.nb-table tbody tr:nth-child(odd) { background: ${TABLE.zebraOdd}; }
.nb-table tbody tr:nth-child(even) { background: ${TABLE.zebraEven}; }
.nb-table tbody tr[data-changed='true'] { background: ${CHANGED_BG}; }
.nb-table .nb-value { font-family: ${MONO}; font-variant-numeric: lining-nums tabular-nums; }
@media ${NARROW_QUERY} {
  .nb-card { --nb-pad: 12px; }
  .nb-page { padding: 16px 12px 32px; }
  button, input[type='text'], select { min-height: ${TOUCH_TARGET}px; min-width: ${TOUCH_TARGET}px; }
  label { display: inline-flex; align-items: center; gap: 6px; min-height: ${TOUCH_TARGET}px; }
  input[type='radio'] { width: 24px; height: 24px; }
}
@media (prefers-reduced-motion: no-preference) {
  button, input[type='text'], select { transition: background-color 150ms ease, border-color 150ms ease; }
  .nb-logo-text { animation: nb-flicker 4.7s infinite; }
  .nb-flame { animation: nb-flame 3.1s ease-in-out infinite; transform-origin: 50% 90%; }
  body::before { animation: nb-fog-a 90s ease-in-out infinite alternate; }
  body::after { animation: nb-fog-b 120s ease-in-out infinite alternate; }
  .nb-table tbody tr[data-changed='true'] { animation: nb-changed-fade 1.6s ease-out 1; }
}
@keyframes nb-changed-fade { from { background-color: ${CHANGED_FADE_START}; } to { background-color: ${CHANGED_BG}; } }
@keyframes nb-flicker {
  0%, 100% { text-shadow: 0 0 14px rgba(240, 164, 58, 0.45); }
  20% { text-shadow: 0 0 10px rgba(240, 164, 58, 0.3); }
  45% { text-shadow: 0 0 16px rgba(240, 164, 58, 0.5); }
  70% { text-shadow: 0 0 11px rgba(240, 164, 58, 0.35); }
}
@keyframes nb-flame {
  0%, 100% { opacity: 1; transform: scaleY(1); }
  30% { opacity: 0.85; transform: scaleY(0.96); }
  60% { opacity: 0.95; transform: scaleY(1.03); }
}
@keyframes nb-fog-a { from { transform: translate3d(-3%, 0, 0); } to { transform: translate3d(4%, 2%, 0); } }
@keyframes nb-fog-b { from { transform: translate3d(3%, 2%, 0); } to { transform: translate3d(-4%, -2%, 0); } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }
}
@media (forced-colors: active) {
  button:disabled { color: GrayText; }
}
`;
