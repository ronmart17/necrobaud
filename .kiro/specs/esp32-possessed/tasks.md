# Implementation plan: ESP32 possessed devices

- [ ] 1. Register header generator
  - [ ] 1.1 Write `scripts/gen-firmware-registers.mjs` that reads the Possessed inverter and Haunted meter descriptors and writes `firmware/esp32-possessed/include/registers_possessed.h` and `registers_haunted.h`
  - [ ] 1.2 Add `"firmware:registers"` to the root package.json scripts and run it once
  - _Requirements: 1.3, 1.4_

- [ ] 2. PlatformIO project
  - [ ] 2.1 Create `platformio.ini` with environments `possessed`, `haunted` and `native`, quiet-boot build flags and the LED pin flag
  - [ ] 2.2 Create `include/profile.h`
  - _Requirements: 1.1, 1.2, 4.1, 5.2_

- [ ] 3. Slave logic in plain C++
  - [ ] 3.1 Implement `crc16` and the `Slave` class in `lib/slave`
  - [ ] 3.2 Write native Unity tests for every case in Requirement 6.2 and the CRC example in 6.3
  - [ ] 3.3 Run `pio test -e native` until green
  - _Requirements: 2.2 to 2.7, 6.1 to 6.3_

- [ ] 4. Arduino glue
  - [ ] 4.1 Write `src/main.cpp`: serial setup, byte feeding, responses, LED blink, 500 ms drift
  - [ ] 4.2 Build both environments with `pio run -e possessed` and `pio run -e haunted`
  - _Requirements: 2.1, 3.1 to 3.3, 4.2, 5.1_

- [ ] 5. Documentation
  - [ ] 5.1 Write `firmware/esp32-possessed/README.md` with build, flash and test steps, the quiet-boot note and the demo stand-in note
  - [ ] 5.2 Update the root README: remove "firmware is planned", add a "Real hardware" section
  - _Requirements: 4.3_
