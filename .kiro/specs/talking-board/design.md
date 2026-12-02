# Design: Talking board interface

## Overview

React components driven by one reducer that consumes `ScanEvent`s and register updates.

| Component | Responsibility |
| --- | --- |
| `App` | Mode switch, device picker, Summon button |
| `Board` | SVG board with glyph positions |
| `Planchette` | Animated pointer; takes a queue of glyphs |
| `SeanceLog` | Transcript of attempts, hex view toggle |
| `RegisterTable` | Live registers, hypotheses, inline edits |
| `ExportPanel` | JSON, CSV and YAML downloads |

## State

```ts
type State = {
  mode: 'crypt' | 'hardware';
  deviceId: string;
  phase: 'idle' | 'scanning' | 'found' | 'failed';
  found?: { config: SerialConfig; address: number };
  log: LogEntry[];
  registers: RegisterRow[];
  glyphQueue: string[];
};
```

## Visual direction

- Dark background (#0e0b14), aged parchment board (#d9c7a1), ink (#2b1d14), candle accent (#f0a43a)
- Serif display font for the board letters, monospace for bytes and values
- The board is drawn in SVG so glyph positions are exact and scale cleanly
- One short sound when the planchette lands on YES, muted by default

## ESPHome export example

```yaml
modbus:
  id: necrobaud_bus
uart:
  baud_rate: 9600
  parity: EVEN
  stop_bits: 1
modbus_controller:
  - id: possessed_inverter
    address: 17
    modbus_id: necrobaud_bus
sensor:
  - platform: modbus_controller
    modbus_controller_id: possessed_inverter
    name: "Grid voltage"
    register_type: read
    address: 0
    value_type: U_WORD
    unit_of_measurement: "V"
    accuracy_decimals: 1
    filters:
      - multiply: 0.1
```

## Testing

- Reducer tests for each event type
- Snapshot tests for the three exporters
- Property test: any register map exports to YAML that parses back with the same number of sensors
