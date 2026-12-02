# Implementation plan: Summoning

- [ ] 1. Set up `apps/web`
  - Vite, React and TypeScript strict mode, linked to `packages/codec`
  - _Requirements: 1.1_

- [ ] 2. Transport layer
  - [ ] 2.1 Define `Transport` and `SerialConfig`
  - [ ] 2.2 Implement the recording transport
  - [ ] 2.3 Implement the Web Serial transport with the 2000 ms boot-log flush
  - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.3_

- [ ] 3. The Crypt
  - [ ] 3.1 Write the three device descriptors
  - [ ] 3.2 Implement `virtualDevice` answering functions 01 to 04 and exception 02
  - [ ] 3.3 Implement the virtual transport with noise on wrong settings and value drift
  - [ ] 3.4 Add property test: wrong settings never produce a valid CRC frame
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [ ] 4. Discovery scanner
  - [ ] 4.1 Implement the scanner as an async generator of `ScanEvent`
  - [ ] 4.2 Add tests: each virtual device is confirmed with its true settings
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [ ] 5. Register sweep
  - [ ] 5.1 Implement block sweep with one-by-one retry on exception 02
  - [ ] 5.2 Implement the 2 second refresh loop
  - _Requirements: 5.1, 5.2, 5.3_

- [ ] 6. Read-only guarantee
  - [ ] 6.1 Add property test: full scan and sweep through the recording transport contains no write function code
  - _Requirements: 6.1, 6.2_

- [ ] 7. Register hypotheses
  - [ ] 7.1 Implement the rule table and scoring
  - [ ] 7.2 Add example tests for each rule
  - _Requirements: 7.1, 7.2, 7.3_
