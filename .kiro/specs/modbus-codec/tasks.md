# Implementation plan: Modbus RTU codec

- [x] 1. Set up `packages/codec`
  - Create the package with TypeScript strict mode, Vitest and fast-check
  - Add the `Result` and `CodecError` types
  - _Requirements: all_

- [x] 2. Implement CRC-16/MODBUS
  - [x] 2.1 Write `crc16`, `appendCrc` and `checkCrc`
  - [x] 2.2 Add example tests with known frames
  - [x] 2.3 Add property test: a single bit flip always fails the check
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 3. Implement read request builder
  - [x] 3.1 Write `buildReadRequest` with range validation
  - [x] 3.2 Reject any function code outside 01 to 04
  - [x] 3.3 Add property test: no output ever contains a write function code
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 4. Implement response parser
  - [x] 4.1 Parse responses to functions 01, 02, 03 and 04
  - [x] 4.2 Parse exception responses with names
  - [x] 4.3 Add property test: the parser never throws for arbitrary bytes
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [x] 5. Implement framing
  - [ ] 5.1 Write `silentIntervalMs`
  - [ ] 5.2 Write `splitFrames` for timestamped bytes
  - [ ] 5.3 Add property test: concatenate and split round trip
  - _Requirements: 4.1, 4.2, 4.3_

- [x] 6. Implement value decoding
  - [ ] 6.1 Decode uint16, int16, uint32, int32 and float32 in both word orders
  - [ ] 6.2 Add property test: uint32 round trip
  - _Requirements: 5.1, 5.2, 5.3_
