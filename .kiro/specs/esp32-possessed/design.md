# Design: ESP32 possessed devices

## Overview

```
JSON descriptors (apps/web/src/crypt/devices)
        |  scripts/gen-firmware-registers.mjs
        v
firmware/esp32-possessed/include/registers_<profile>.h
        |
        v
src/main.cpp  -- Arduino glue: Serial, LED, drift timer
lib/slave/    -- pure C++: crc16, frame assembly, request handling
test/         -- PlatformIO native unit tests for lib/slave
```

## Files

| File | Responsibility |
| --- | --- |
| `platformio.ini` | Environments `possessed`, `haunted` (board `esp32dev`, framework arduino) and `native` (tests). Build flags: `-DCORE_DEBUG_LEVEL=0`, `-DPROFILE_POSSESSED` or `-DPROFILE_HAUNTED`, `-DLED_PIN=2` |
| `include/profile.h` | Selects baud, framing (`SERIAL_8E1` or `SERIAL_8N1`), slave address and register header from the profile flag |
| `include/registers_possessed.h`, `include/registers_haunted.h` | Generated. Arrays of `{address, base, drift, kind}` for holding and input registers. Header comment: generated, do not edit |
| `lib/slave/crc16.h/.cpp` | CRC-16/MODBUS |
| `lib/slave/slave.h/.cpp` | `class Slave { feed(byte, nowMicros); bool frameReady(nowMicros); size_t respond(uint8_t* out); }` with no Arduino includes |
| `lib/slave/registers.h` | Register table types and lookup |
| `src/main.cpp` | `Serial.begin(baud, framing)`, read bytes into `Slave`, write responses, LED blink, drift update every 500 ms |
| `test/test_slave/test_main.cpp` | Unity tests for Requirement 6 |
| `README.md` | How to build, flash and test; quiet-boot note; "this is a demo stand-in" note |
| `scripts/gen-firmware-registers.mjs` (repo root) | Reads the descriptors and writes the two headers |

## Request handling

1. Accumulate bytes. If the gap since the last byte exceeds the silent interval, the previous buffer is a complete frame.
2. Drop frames shorter than 4 bytes or with a bad CRC.
3. Drop frames whose address is not ours.
4. Function 03 or 04: validate quantity 1 to 125; if any address in range is unmapped, answer exception 02; else answer with byte count and big-endian values.
5. Any other function: answer exception 01.

## Drift

Every 500 ms, each input register gets `base + random(-drift, +drift)`. Counter pairs add a small positive increment to a 32-bit value and split it into high and low words.

## Commands

| Task | Command (from `firmware/esp32-possessed`) |
| --- | --- |
| Regenerate headers | `npm run firmware:registers` (repo root) |
| Native tests | `pio test -e native` |
| Build possessed | `pio run -e possessed` |
| Flash possessed | `pio run -e possessed -t upload` |
| Build haunted | `pio run -e haunted` |
| Flash haunted | `pio run -e haunted -t upload` |

If `pio` is not on the PATH, use the PlatformIO extension's terminal or `%USERPROFILE%\.platformio\penv\Scripts\pio.exe`.

## Correctness properties

| Property | Requirement |
| --- | --- |
| No request ever changes a stored value | 2.6 |
| Frames with a single flipped bit are never answered | 2.3 |
| Wrong-address frames are never answered | 2.3 |
