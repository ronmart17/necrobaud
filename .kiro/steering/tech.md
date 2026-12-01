---
inclusion: always
---

# Tech stack

## Web app (apps/web)

- Vite + React + TypeScript (strict mode)
- Static site only. No backend, no database, no analytics
- Deployed to GitHub Pages or Cloudflare Pages (HTTPS is required for Web Serial)
- Web Serial API for real hardware. Supported in desktop Chrome and Edge only; the app must detect this and fall back to virtual devices
- Tests: Vitest for unit tests, fast-check for property-based tests

## Shared codec (packages/codec)

- Pure TypeScript, no DOM and no Node APIs, so it runs in the browser, in tests and in the MCP server
- Modbus RTU: CRC-16 (poly 0xA001, init 0xFFFF, low byte first), read functions 01, 02, 03, 04 only, exception responses
- Frame boundaries use the 3.5 character silent interval, computed from the current baud rate
- Every function must be total: invalid input returns a typed error, never throws

## MCP server (mcp/)

- Node + TypeScript, official MCP SDK, serialport package
- Reuses packages/codec
- Read-only tools: list_ports, summon, read_registers

## Firmware (firmware/)

- ESP32, Arduino framework via PlatformIO
- Acts as a Modbus RTU slave over USB serial, default 9600 baud, 8E1, address 17
- Emulates the register map of a legacy inverter. This is a demo stand-in, documented as such

## Conventions

- Small pure functions, explicit types, no any
- Each spec in .kiro/specs drives one module. Write the spec first, then the code
- Property tests live next to the code they test
- Commit messages in English, imperative mood
