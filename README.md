# Necrobaud

Necrobaud talks to orphaned serial devices and works out how to reach them: baud rate, framing, Modbus address and which registers answer. It then exports a register map you can use in modern tools.

## Try it

Open **https://ronmart17.github.io/necrobaud/**

No hardware is needed:

1. Keep the mode on **Crypt** and pick a virtual device.
2. Press **Summon**.
3. Watch the board. The planchette moves to each discovery: baud rate, parity, address, then the registers that respond.
4. When the register table is filled, use **Export JSON**, **Export CSV** or **Export ESPHome YAML** in the Resurrection panel.

**Hardware** mode uses Web Serial and appears only in desktop Chrome or Edge.

## What it does

- **Summoning**: scans baud rates and parity, listens for spontaneous traffic and probes common Modbus slave addresses.
- **Interrogation**: sweeps register ranges with read functions and shows live values.
- **Hypotheses**: guesses the type and scale of each register with a confidence level, using deterministic rules. They are always labelled as hypotheses.
- **Resurrection**: exports the map as JSON, CSV and ESPHome `modbus_controller` YAML.
- **Crypt**: virtual devices run in the browser, so anyone can try it. The devices are listed in [docs/devices.md](docs/devices.md).

## Real hardware

The repository includes demo firmware for an ESP32 in [firmware/esp32-possessed](firmware/esp32-possessed/README.md). It turns the board into a Modbus RTU slave that answers with the same register maps as two of the virtual devices. It is a demo stand-in, not a real inverter or meter.

| Profile | Emulates | Baud | Framing | Slave address |
| --- | --- | --- | --- | --- |
| `possessed` | Possessed inverter | 9600 | 8E1 | 17 |
| `haunted` | Haunted meter | 19200 | 8N1 | 1 |

The slave supports read functions 03 and 04 only and answers every write function with an exception. Build, flash and test steps are in the [firmware README](firmware/esp32-possessed/README.md).

To use it with Necrobaud:

1. Flash one profile to the ESP32 and leave it connected over USB, or connect your own RS-485 device through an RS-485 adapter.
2. Open the app in desktop Chrome or Edge. Web Serial is not available in other browsers.
3. Switch the mode to **Hardware** and choose the serial port in the browser prompt.
4. Press **Summon**.

**Status:** both firmware environments (`possessed` and `haunted`) build with PlatformIO, and the 41 native unit tests pass for both profiles. The `possessed` profile has been flashed to an ESP32 DevKit V1 and verified end to end: Necrobaud found it at 9600 baud, 8E1, address 17 and read its registers live. The `haunted` profile has not been tried on a board yet.

If a board does not answer: many USB-serial adapters wire DTR and RTS to the ESP32 reset and boot pins, and an ESP32 held by those lines stays silent. Necrobaud releases both lines right after opening the port, then waits out the reboot.

## How it works

```mermaid
flowchart LR
  UI["Board UI<br/>apps/web/src/board"] --> Summon["summon.ts"]
  Summon --> Scanner["scanner<br/>summoning/scanner.ts"]
  Summon --> Sweep["sweep and refresh<br/>registers/sweep.ts"]
  Scanner --> Transport{{"Transport interface<br/>transport/types.ts"}}
  Sweep --> Transport
  Transport --> WebSerial["Web Serial<br/>transport/webSerial.ts"]
  Transport --> Virtual["Virtual device<br/>transport/virtual.ts + crypt/devices/*.json"]
  Codec[("packages/codec<br/>CRC, framing, requests, responses")] -.-> Scanner
  Codec -.-> Sweep
  Codec -.-> Transport
```

The app reaches devices only through the transport interface, so a virtual device and a real port are interchangeable. `packages/codec` is pure TypeScript with no DOM or Node dependencies. It builds read requests, checks CRC-16 and parses responses and exceptions.

## Read-only by design

Necrobaud never sends a Modbus write function code. A property test enforces this: [apps/web/src/summoning/readOnly.property.test.ts](apps/web/src/summoning/readOnly.property.test.ts).

The test uses fast-check to generate a random virtual device, random seed and, half of the time, an address nobody answers to. It runs a full scan, then a sweep and refresh if a device was confirmed, all through a recording transport. It then asserts that every recorded request has a function code in 01, 02, 03 or 04, and none in 05, 06, 15, 16, 22 or 23.

## How Kiro was used

| Kiro feature | What it does here | Where |
| --- | --- | --- |
| Steering | Product rules (read-only, hypotheses never shown as facts, no backend), tech stack and repository layout, loaded into every session | `.kiro/steering/product.md`, `.kiro/steering/tech.md`, `.kiro/steering/structure.md` |
| Specs | Four specs written up front, before any code, each with requirements, design and tasks. Kiro then implemented them task by task | `.kiro/specs/modbus-codec`, `.kiro/specs/summoning`, `.kiro/specs/talking-board`, `.kiro/specs/esp32-possessed` |
| Property-based tests | Correctness properties from the designs, written with fast-check: 10 `*.property.test.ts` files and 29 `fc.assert` calls in 18 test files | `packages/codec/src/{crc,framing,response}.property.test.ts`, `apps/web/src/{board/queue,export/esphome,registers/counter,registers/hypotheses,registers/sweep,summoning/readOnly,transport/virtual}.property.test.ts` |
| Hook: Codec guardian | When a file in `packages/codec/src` is edited, runs the codec typecheck and tests and reports failures | `.kiro/hooks/codec-guardian.kiro.hook` |
| Hooks: New ghost | When a virtual device descriptor is created or changed, regenerates `docs/devices.md` with `scripts/generate-devices-doc.mjs`, checks the device is registered and runs the scanner and crypt tests | `.kiro/hooks/new-ghost.kiro.hook`, `.kiro/hooks/new-ghost-created.kiro.hook` |

At the time of writing there are 321 tests in 41 files: 61 tests in 9 files in `packages/codec` and 260 tests in 32 files in `apps/web`.

## Run locally

Requires Node.js and npm. From the repository root:

```sh
npm ci
npm run dev -w @necrobaud/web          # Vite dev server
npm test -w @necrobaud/codec           # codec tests
npm test -w @necrobaud/web             # web app tests
npm run typecheck -w @necrobaud/codec
npm run typecheck -w @necrobaud/web
npm run build -w @necrobaud/web        # tsc --noEmit, then vite build
npm run docs:devices                   # regenerate docs/devices.md
```

Web Serial needs a secure context. `localhost` works for development.

## Known limits

- Web Serial works only in desktop Chrome and Edge. Other browsers get Crypt mode only.
- Only Modbus RTU is supported, and only read functions 01 to 04.
- Type and scale hypotheses are guesses from deterministic rules. Check them against the real device.
- Only the `possessed` firmware profile has been verified on a real board; `haunted` has not. See [Real hardware](#real-hardware).
- The read-only MCP server (`mcp/`) is planned and not in the repository yet.

## License

[MIT](LICENSE)
