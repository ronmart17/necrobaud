# Design: Modbus RTU codec

## Overview

A small, dependency-free TypeScript library. Every public function returns a `Result` instead of throwing, which makes it safe to feed arbitrary bytes from an unknown device.

```ts
type Result<T, E = CodecError> = { ok: true; value: T } | { ok: false; error: E };

type CodecError =
  | { kind: 'crc'; expected: number; actual: number }
  | { kind: 'length'; expected: number; actual: number }
  | { kind: 'range'; field: 'address' | 'start' | 'quantity'; value: number }
  | { kind: 'forbidden_function'; code: number }
  | { kind: 'truncated' }
  | { kind: 'unexpected_function'; code: number };
```

## Files

| File | Responsibility |
| --- | --- |
| `src/crc.ts` | `crc16(bytes)`, `appendCrc(bytes)`, `checkCrc(frame)` |
| `src/functions.ts` | `READ_FUNCTIONS = [1, 2, 3, 4]`, `WRITE_FUNCTIONS = [5, 6, 15, 16, 22, 23]` |
| `src/request.ts` | `buildReadRequest({ address, fn, start, quantity })` |
| `src/response.ts` | `parseResponse(frame, expected?)` returning data or exception |
| `src/exceptions.ts` | Table of exception codes 01 to 0B with names |
| `src/framing.ts` | `silentIntervalMs(baud)`, `splitFrames(timestampedBytes, baud)` |
| `src/values.ts` | uint16, int16, uint32, int32, float32 in AB CD and CD AB |
| `src/index.ts` | Public exports |

## Key decisions

- **Read only by construction.** `buildReadRequest` takes `fn: 1 | 2 | 3 | 4` at the type level and checks it again at runtime, because callers may pass values from untyped sources.
- **No throwing.** Parsers check length before every index access.
- **Timing is data.** The frame splitter receives `{ byte, t }` pairs so it can be tested without a serial port.

## Exception names

| Code | Name |
| --- | --- |
| 01 | Illegal function |
| 02 | Illegal data address |
| 03 | Illegal data value |
| 04 | Server device failure |
| 05 | Acknowledge |
| 06 | Server device busy |
| 08 | Memory parity error |
| 0A | Gateway path unavailable |
| 0B | Gateway target failed to respond |

## Correctness properties

| Property | Requirement |
| --- | --- |
| Any single bit flip in a valid frame fails the CRC check | 1.3 |
| No built request contains a write function code | 2.4 |
| The parser never throws for any byte array | 3.5 |
| Frames separated by long gaps survive concatenation and splitting | 4.3 |
| uint32 to registers to uint32 round trips in both word orders | 5.2 |

## Testing

Vitest with fast-check. Example tests use known frames, for example a request to slave 1, function 03, start 0, quantity 10, whose CRC is `C5 CD`.
