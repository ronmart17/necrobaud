# Design: Summoning

## Overview

```
UI  <--events--  Scanner / Sweeper  --requests-->  Transport  -->  Web Serial port
                        |                                 \-->  Virtual device (Crypt)
                        v
                  packages/codec
```

## Files

| File | Responsibility |
| --- | --- |
| `apps/web/src/transport/types.ts` | `Transport`, `SerialConfig { baud, dataBits, parity, stopBits }` |
| `apps/web/src/transport/webSerial.ts` | Web Serial implementation, boot-log flush |
| `apps/web/src/transport/virtual.ts` | Routes bytes to a virtual device, simulates wrong-settings noise |
| `apps/web/src/transport/recording.ts` | Wraps any transport and records every request (for tests) |
| `apps/web/src/crypt/devices/*.json` | Device descriptors |
| `apps/web/src/crypt/virtualDevice.ts` | Answers Modbus requests from a descriptor |
| `apps/web/src/summoning/scanner.ts` | Async generator that yields `ScanEvent`s |
| `apps/web/src/registers/sweep.ts` | Block sweep and refresh loop |
| `apps/web/src/registers/hypotheses.ts` | Rule table and scoring |

## Device descriptor

```json
{
  "id": "possessed-inverter",
  "name": "Possessed inverter",
  "serial": { "baud": 9600, "dataBits": 8, "parity": "even", "stopBits": 1 },
  "address": 17,
  "holding": { "0": 1, "1": 300 },
  "input": {
    "0": { "base": 2301, "drift": 15 },
    "1": { "base": 5000, "drift": 3 },
    "2": { "base": 1840, "drift": 120 },
    "3": { "base": 412, "drift": 4 }
  }
}
```

The same descriptor format will later generate the ESP32 firmware register table.

## Scan events

```ts
type ScanEvent =
  | { type: 'trying'; config: SerialConfig; address: number }
  | { type: 'heard'; config: SerialConfig; bytes: number }
  | { type: 'confirmed'; config: SerialConfig; address: number }
  | { type: 'failed'; reason: string };
```

## Timing

- Response timeout: 150 ms plus the silent interval
- Spontaneous traffic window: 300 ms per setting
- A full scan of 32 settings and 6 addresses takes under 60 seconds in the worst case. The order puts the most common settings first so the demo device is found in seconds

## Hypothesis rules

A rule is `{ name, unit, scale, test(samples) -> confidence }`. Confidence is high when the value stays inside the range across all samples, medium when it does for most, low otherwise. Rules run in a fixed order and the best score wins.

## Correctness properties

| Property | Requirement |
| --- | --- |
| A recording transport never sees a write function code during scan and sweep | 6.2 |
| The scanner confirms each virtual device with its true settings | 4.1 to 4.5 |
| A virtual device with wrong settings never produces a valid CRC frame | 3.2 |
