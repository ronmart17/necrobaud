# Implementation plan: Talking board interface

- [x] 1. State and reducer
  - [x] 1.1 Define `State` and the reducer for scan events and register updates
  - [x] 1.2 Add reducer tests
  - _Requirements: 2.1, 2.2, 2.3, 4.1_

- [x] 2. Board and planchette
  - [x] 2.1 Draw the SVG board with glyph positions
  - [x] 2.2 Animate the planchette through a glyph queue, 250 ms per glyph
  - [x] 2.3 Respect reduced motion and show the result as text
  - _Requirements: 1.1, 2.1, 2.2, 2.3, 2.4, 6.1_

- [x] 3. Controls
  - [x] 3.1 Mode switch, device picker and Summon button
  - [x] 3.2 Explanation line and browser support notice
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 4. Séance transcript
  - [x] 4.1 Transcript list, newest first, with hex toggle
  - _Requirements: 3.1, 3.2_

- [x] 5. Register table
  - [x] 5.1 Live table with change highlight
  - [x] 5.2 Inline edit of name, scale and unit
  - _Requirements: 4.1, 4.2, 4.3_

- [x] 6. Export
  - [x] 6.1 JSON and CSV exporters
  - [x] 6.2 ESPHome YAML exporter
  - [x] 6.3 Property test: YAML parses back with one sensor per register
  - _Requirements: 5.1, 5.2, 5.3_

- [x] 7. Polish and accessibility
  - [x] 7.1 Keyboard navigation and focus styles
  - [x] 7.2 Check contrast on the dark theme
  - _Requirements: 6.1, 6.2, 6.3_
- [x] 8. Wire the app end to end
  - [x] 8.1 Fix the codec tsconfig so TextEncoder in crc.test.ts type-checks
  - [x] 8.2 Run the summoning scanner on Summon against the selected transport and dispatch every ScanEvent to the reducer
  - [x] 8.3 On confirmed, start the register sweep and refresh loop, apply hypotheses and feed the RegisterTable
  - [x] 8.4 Enable the ExportPanel with the real register data
  - [x] 8.5 Run all tests and tsc, then start the dev server
  - _Requirements: 1.1, 2.1, 2.2, 2.3, 3.1, 4.1, 5.1_
- [x] 9. Improve the demo
  - [x] 9.1 Add the AC power (W) hypothesis rule and lower confidence by one level on holding registers
  - [x] 9.2 Change the scan framing order to 8N1, 8E1, 8O1, 8N2 and update the scan tests
  - [x] 9.3 Label the second probe of a match as Confirming and failed settings as No answer at 9600 baud 8N1 in the transcript
  - [x] 9.4 Polish the UI: centered max-width layout, vignette and candlelight glow, parchment gradients, lining numerals, themed buttons, inputs and device picker
  - [x] 9.5 Draw a heart-shaped planchette with a round window over the current glyph, keeping reduced motion and AA contrast
  - [x] 9.6 Run all tests and tsc
  - _Requirements: 2.1, 2.2, 2.3, 3.1, 4.1, 6.1, 6.2, 6.3_
- [x] 10. Deploy, fixes and look and feel
  - [x] 10.1 Set the Vite base to /necrobaud/ for production and add the GitHub Pages deploy workflow
  - [x] 10.2 Show The board says only after the planchette finishes, reserve space for Cancel, show the current scan attempt under the board
  - [x] 10.3 Self-hosted fonts, logo with candle flicker and tagline, drifting fog, ghost favicon, footer and 390 px layout
  - [x] 10.4 Board decorations in SVG, dark cards with parchment headings, zebra register table with change highlight
  - [x] 10.5 Run all tests, tsc and the production build
  - _Requirements: 1.1, 2.1, 2.2, 2.3, 4.1, 6.1, 6.2, 6.3_
- [x] 11. Hypothesis fixes, hooks and README
  - [x] 11.1 Write regression tests first, then fix the frequency, 32-bit counter and AC power hypotheses for the Possessed inverter
  - [x] 11.2 Make the tagline visible under the logo
  - [x] 11.3 Add the Codec guardian and New ghost hooks and generate docs/devices.md
  - [x] 11.4 Run all tests and tsc, then rewrite README.md with counted test numbers
  - _Requirements: 4.1, 4.2, 6.1_
