# Requirements: Talking board interface

## Introduction

The interface turns discovery into a séance. A planchette glides across an original spirit board and spells out what the scanner finds. The design is original: it must not use the word "Ouija" or copy any trademarked board.

## Requirements

### Requirement 1: The board

**User story:** As a visitor, I want to understand what Necrobaud does within seconds of opening it.

#### Acceptance criteria

1. THE home screen SHALL show a spirit board with the letters A to Z, the digits 0 to 9, YES, NO and GOODBYE, a Summon button and a mode switch between Crypt and Hardware.
2. WHEN in Crypt mode THEN the app SHALL let the user pick one of the three virtual devices, with the Possessed inverter selected by default.
3. THE app SHALL show a one-line explanation under the board: "Plug in a machine whose maker is gone. The board will tell you how to speak to it."

### Requirement 2: The planchette spells the discovery

**User story:** As a visitor, I want to see the answer appear on the board.

#### Acceptance criteria

1. WHEN the scanner emits `trying` events THEN the planchette SHALL drift between YES and NO.
2. WHEN a device is confirmed THEN the planchette SHALL spell the baud rate, the framing (for example 8E1), the word MODBUS and the address, one glyph every 250 ms, and finish on YES.
3. WHEN the scan fails THEN the planchette SHALL move to GOODBYE.
4. WHEN the user prefers reduced motion THEN the app SHALL show the result as text without animation.

### Requirement 3: Séance transcript

**User story:** As a technician, I want to see exactly what was tried.

#### Acceptance criteria

1. THE app SHALL show a transcript of each attempt with its settings and outcome, newest first.
2. THE transcript SHALL show raw request and response bytes in hexadecimal on demand.

### Requirement 4: Register table

**User story:** As a technician, I want the discovered registers in a table I can work with.

#### Acceptance criteria

1. THE app SHALL show a live table with type (holding or input), address, raw value, hypothesis, scaled value with unit, and confidence.
2. THE table SHALL highlight values that changed since the previous refresh.
3. THE user SHALL be able to edit the name, scale and unit of any register.

### Requirement 5: Resurrection (export)

**User story:** As a technician, I want to take the map into my own tools.

#### Acceptance criteria

1. THE app SHALL export the device settings and register map as JSON, CSV and an ESPHome `modbus_controller` YAML snippet.
2. THE exported files SHALL include the user's edits.
3. THE YAML export SHALL be valid YAML with one sensor per register.

### Requirement 6: Accessibility

#### Acceptance criteria

1. EVERY result shown by the planchette SHALL also be available as text.
2. ALL controls SHALL be operable with the keyboard.
3. Text contrast SHALL meet WCAG AA on the dark theme.
