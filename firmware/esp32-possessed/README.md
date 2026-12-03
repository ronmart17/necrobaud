# esp32-possessed

Demo firmware that turns an ESP32 into a Modbus RTU slave over its USB serial port, so Necrobaud can be shown against real hardware.

## This is a demo stand-in

This firmware is an ESP32 emulating a legacy inverter or meter for demos. It is not a real inverter or meter. It answers with the same register maps as the virtual devices in `apps/web/src/crypt/devices`.

Target boards: ESP32 DevKit V1 and NodeMCU ESP-32S.

## Profiles

| Environment | Emulates | Baud | Framing | Slave address |
| --- | --- | --- | --- | --- |
| `possessed` | Possessed inverter | 9600 | 8E1 | 17 |
| `haunted` | Haunted meter | 19200 | 8N1 | 1 |

The profile is selected by a `-DPROFILE_*` build flag and read by `include/profile.h`.

The slave supports functions 03 and 04 only. It answers exception 02 for unmapped registers and exception 01 for any other function, including all write functions. It never changes a stored value on request.

## Build

From `firmware/esp32-possessed`:

```
pio run -e possessed
pio run -e haunted
```

If `pio` is not on the PATH, use the PlatformIO extension's terminal or `%USERPROFILE%\.platformio\penv\Scripts\pio.exe`.

Measured build sizes:

| Environment | Flash | RAM |
| --- | --- | --- |
| `possessed` | 265,301 B (20.2%) | 22,160 B (6.8%) |
| `haunted` | 265,317 B (20.2%) | 22,160 B (6.8%) |

## Flash

```
pio run -e possessed -t upload
pio run -e haunted -t upload
```

## Native tests

```
pio test -e native
```

The native environment compiles the plain C++ in `lib/slave` on the host, so it needs a host `gcc`. On Windows that compiler may be absent. Run the tests under WSL or MinGW-w64, or in CI.

## Quiet boot

The firmware is built with `-DCORE_DEBUG_LEVEL=0`, which disables Arduino core debug output. Boot messages on the same UART would pollute the Modbus line, and the firmware prints nothing except Modbus responses.

The ESP32 ROM bootloader still prints a short message at 115200 baud on reset. Necrobaud discards it by waiting 2 seconds after opening the port.

## Regenerating the register tables

The register tables in `include/registers_possessed.h` and `include/registers_haunted.h` are generated from the JSON descriptors in `apps/web/src/crypt/devices`. Do not edit them by hand. After changing a descriptor, run this from the repository root:

```
npm run firmware:registers
```
