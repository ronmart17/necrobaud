# Requirements: Modbus RTU codec

## Introduction

`packages/codec` is a pure TypeScript package that builds and parses Modbus RTU frames for read-only device discovery. It has no DOM or Node dependencies so it runs in the browser, in tests and in the MCP server.

## Requirements

### Requirement 1: CRC

**User story:** As the summoning engine, I want a correct CRC-16/MODBUS so that I only trust valid frames.

#### Acceptance criteria

1. THE codec SHALL compute CRC-16/MODBUS (reflected polynomial 0xA001, initial value 0xFFFF) and append it low byte first.
2. WHEN a frame's CRC does not match its content THEN the parser SHALL return an error of kind `crc`.
3. FOR ANY valid frame, flipping any single bit SHALL make CRC validation fail.

### Requirement 2: Read requests only

**User story:** As a technician, I want Necrobaud to be unable to write to my device so that probing an unknown machine is safe.

#### Acceptance criteria

1. THE codec SHALL build requests only for function codes 01, 02, 03 and 04.
2. WHEN asked to build any other function code THEN the codec SHALL return an error of kind `forbidden_function` and SHALL NOT produce bytes.
3. THE codec SHALL accept slave addresses 1 to 247, start addresses 0 to 65535, and quantities 1 to 125 for registers or 1 to 2000 for coils and inputs, and SHALL return an error of kind `range` otherwise.
4. FOR ANY input, no byte array produced by the codec SHALL contain a write function code (05, 06, 15, 16, 22, 23) in the function position.

### Requirement 3: Response parsing

**User story:** As the summoning engine, I want typed responses so that I can tell data, exceptions and noise apart.

#### Acceptance criteria

1. WHEN given a valid response to function 03 or 04 THEN the parser SHALL return the slave address, the function code and an array of unsigned 16-bit values.
2. WHEN given a valid response to function 01 or 02 THEN the parser SHALL return an array of booleans of the requested length.
3. WHEN the function byte has bit 0x80 set THEN the parser SHALL return an exception with its code and its standard name (01 Illegal function to 0B Gateway target failed to respond).
4. WHEN the byte count field does not match the frame length THEN the parser SHALL return an error of kind `length`.
5. FOR ANY byte array input THE parser SHALL return either a result or a typed error and SHALL NOT throw.

### Requirement 4: Framing

**User story:** As the transport layer, I want to split a raw byte stream into frames so that I can parse responses from real serial ports.

#### Acceptance criteria

1. THE codec SHALL compute the 3.5 character silent interval for a baud rate, using 11 bits per character, and SHALL use 1.75 ms for baud rates above 19200.
2. WHEN given timestamped bytes THEN the frame splitter SHALL start a new frame after any gap longer than the silent interval.
3. FOR ANY sequence of valid frames separated by gaps longer than the silent interval, splitting the concatenated stream SHALL return the original frames.

### Requirement 5: Value decoding

**User story:** As the hypothesis engine, I want 32-bit values decoded so that I can recognise energy counters and floats.

#### Acceptance criteria

1. THE codec SHALL decode a pair of registers as uint32, int32 and float32 in both word orders (AB CD and CD AB).
2. FOR ANY uint32 value, encoding it to two registers and decoding them SHALL return the original value in both word orders.
3. THE codec SHALL decode a single register as uint16 and int16.
