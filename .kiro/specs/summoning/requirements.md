# Requirements: Summoning (transport, crypt and discovery)

## Introduction

This feature finds out how to talk to an unknown serial device: baud rate, framing, Modbus address and which registers respond. It works the same with a real device over Web Serial and with virtual devices in the browser.

## Requirements

### Requirement 1: One transport interface

**User story:** As a developer, I want real and virtual devices behind the same interface so that every feature can be tested without hardware.

#### Acceptance criteria

1. THE app SHALL access devices only through a `Transport` interface with `open(config)`, `write(bytes)`, `onData(callback)` and `close()`.
2. THE app SHALL provide a Web Serial transport and a virtual transport that implement the same interface.

### Requirement 2: Real hardware over Web Serial

**User story:** As a technician, I want to plug a device into my PC and summon it from the browser.

#### Acceptance criteria

1. WHEN the browser does not support `navigator.serial` THEN the app SHALL start in Crypt mode and explain that real hardware needs desktop Chrome or Edge.
2. WHEN the user chooses hardware mode and presses Summon THEN the app SHALL ask the browser for a serial port.
3. WHEN a port is opened THEN the transport SHALL wait 2000 ms and discard buffered bytes before probing, to ignore boot logs.

### Requirement 3: The Crypt (virtual devices)

**User story:** As a judge without hardware, I want realistic virtual devices so that I can try every feature.

#### Acceptance criteria

1. THE app SHALL ship three virtual devices defined in JSON descriptors:
   - Possessed inverter: 9600 baud, 8E1, address 17, holding and input registers
   - Haunted meter: 19200 baud, 8N1, address 1, input registers with 32-bit energy counters
   - Silent drive: 9600 baud, 8N2, address 3, input registers only
2. WHEN the transport configuration does not match a virtual device THEN it SHALL reply with random bytes or stay silent, like real hardware.
3. WHEN a request targets an unmapped register THEN the virtual device SHALL reply with exception 02.
4. Virtual device values SHALL drift slightly over time so the table looks alive.

### Requirement 4: Discovery scan

**User story:** As a technician, I want Necrobaud to find the right settings for me.

#### Acceptance criteria

1. THE scanner SHALL try baud rates 9600, 19200, 4800, 2400, 1200, 38400, 57600 and 115200, in that order, with framings 8E1, 8N1, 8O1 and 8N2.
2. FOR EACH setting THE scanner SHALL first listen for 300 ms for spontaneous traffic and then send a function 03 request for register 0 to addresses 1, 2, 3, 10, 17 and 247.
3. THE scanner SHALL confirm a match only after two consecutive responses with a valid CRC, including exception responses.
4. THE scanner SHALL emit progress events (trying, heard, confirmed, failed) for the user interface.
5. WHEN a match is confirmed THEN the scanner SHALL stop.

### Requirement 5: Register sweep

**User story:** As a technician, I want to see every register that answers.

#### Acceptance criteria

1. WHEN a device is confirmed THEN the app SHALL sweep holding registers (03) and input registers (04) 0 to 199 in blocks of 10.
2. WHEN a block returns exception 02 THEN the app SHALL retry its registers one by one.
3. THE app SHALL record every responding register with its raw value and refresh values every 2 seconds.

### Requirement 6: Read only

**User story:** As a technician, I want a guarantee that discovery never changes my device.

#### Acceptance criteria

1. THE summoning engine SHALL build requests only through the codec read builder.
2. FOR ANY full scan and sweep against virtual devices, a recording transport SHALL show that no request contained a write function code.

### Requirement 7: Register hypotheses

**User story:** As a technician, I want a first guess at what each register means.

#### Acceptance criteria

1. THE app SHALL propose a meaning, scale and unit for each register using deterministic rules, with a confidence of low, medium or high.
2. THE rules SHALL include at least: mains voltage (raw 2000 to 2600 with scale 0.1 V), frequency (4950 to 5050 or 5950 to 6050 with scale 0.01 Hz), temperature (150 to 900 with scale 0.1 C), status or flags (values that are powers of two), and 32-bit counters (adjacent registers whose combined value only grows).
3. THE app SHALL always label these as hypotheses and SHALL let the user override them.
