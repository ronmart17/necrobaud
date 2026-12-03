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
