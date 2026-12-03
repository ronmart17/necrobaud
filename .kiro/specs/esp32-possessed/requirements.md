# Requirements: ESP32 possessed devices (demo firmware)

## Introduction

Firmware that turns an ESP32 board into a Modbus RTU slave over its USB serial port, so Necrobaud can be demonstrated against real hardware. Two profiles exist: the Possessed inverter and the Haunted meter. They emulate the same register maps as the virtual devices in `apps/web/src/crypt/devices`. The firmware is a demo stand-in and is documented as such: it is not a real inverter or meter.

Target boards: ESP32 DevKit V1 and NodeMCU ESP-32S (both ESP32-WROOM-32, USB serial through an on-board bridge).

## Requirements

### Requirement 1: Two profiles from the same descriptors

**User story:** As the demo author, I want the hardware to answer exactly like the virtual devices, so the web app shows the same register map with or without hardware.

#### Acceptance criteria

1. THE firmware SHALL be built with PlatformIO, Arduino framework, in `firmware/esp32-possessed`.
2. THE firmware SHALL provide two build environments: `possessed` (9600 baud, 8E1, address 17) and `haunted` (19200 baud, 8N1, address 1).
3. THE register tables SHALL be generated from the JSON descriptors in `apps/web/src/crypt/devices` by a script, into a header file. The firmware SHALL NOT hard-code register values by hand.
4. WHEN a descriptor changes THEN regenerating the header SHALL be one command: `npm run firmware:registers`.

### Requirement 2: Modbus RTU slave over USB serial

**User story:** As Necrobaud, I want to talk to the board as if it were an unknown field device.

#### Acceptance criteria

1. THE firmware SHALL open the USB serial port with the profile's baud rate and framing.
2. THE firmware SHALL detect the end of a request frame after a silence of 3.5 characters, computed from the baud rate, with 1.75 ms above 19200 baud.
3. THE firmware SHALL answer only requests addressed to its own slave address, and SHALL stay silent for any other address and for any frame with a bad CRC.
4. THE firmware SHALL support functions 03 (read holding registers) and 04 (read input registers).
5. WHEN a request covers an unmapped register THEN the firmware SHALL answer with exception 02.
6. WHEN a request uses any other function code, including any write function, THEN the firmware SHALL answer with exception 01 and SHALL NOT change any value.
7. Responses SHALL use CRC-16/MODBUS appended low byte first.

### Requirement 3: Behave like a living machine

**User story:** As a viewer of the demo, I want the values to move like a real inverter.

#### Acceptance criteria

1. Input register values SHALL drift around their base value within the descriptor's drift, updated every 500 ms.
2. 32-bit counter pairs SHALL only increase.
3. Holding registers SHALL not change.

### Requirement 4: Quiet boot

**User story:** As Necrobaud, I want as little noise as possible when the port opens.

#### Acceptance criteria

1. THE firmware SHALL build with Arduino core debug output disabled.
2. THE firmware SHALL print nothing on the serial port except Modbus responses.
3. THE README for the firmware SHALL explain that the ESP32 ROM bootloader still prints a short message at 115200 baud on reset, and that Necrobaud discards it by waiting 2 seconds after opening the port.

### Requirement 5: Visible activity

#### Acceptance criteria

1. WHEN a valid request for this slave arrives THEN the on-board LED (GPIO 2) SHALL blink for 30 ms.
2. THE LED pin SHALL be configurable per environment.

### Requirement 6: Verifiable without the web app

**User story:** As a developer, I want to test the firmware logic on my PC.

#### Acceptance criteria

1. THE frame handling, CRC and register lookup SHALL live in plain C++ files with no Arduino dependency, so they compile in a PlatformIO `native` test environment.
2. THE native tests SHALL cover: a valid 03 request, a valid 04 request, a wrong address (no answer), a bad CRC (no answer), an unmapped register (exception 02), and every write function code (exception 01).
3. THE expected CRC of the request `01 03 00 00 00 0A` SHALL be `C5 CD`.
