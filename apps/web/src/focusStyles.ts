/** Keyboard focus styles for the dark theme (#0e0b14 background, #f0a43a candle accent). */
export const FOCUS_CSS = `
body { background: #0e0b14; margin: 0; }
:where(button, input, select, textarea, a, [tabindex]):focus-visible {
  outline: 3px solid #f0a43a;
  outline-offset: 2px;
}
:where(input[type='text'], select) { background: #d9c7a1; color: #2b1d14; }
@media (forced-colors: active) {
  :where(button, input, select, textarea, a, [tabindex]):focus-visible { outline-color: Highlight; }
}
`;
