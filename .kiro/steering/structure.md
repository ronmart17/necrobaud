---
inclusion: always
---

# Repository structure

```
necrobaud/
  .kiro/
    steering/      product, tech, structure and domain rules
    specs/         one folder per feature: requirements.md, design.md, tasks.md
    hooks/         agent hooks
  packages/
    codec/         Modbus RTU framing, CRC, parsing, types (shared)
  apps/
    web/           the Necrobaud web app
      src/
        transport/ Web Serial and virtual-device transports, same interface
        summoning/ baud, parity and address discovery
        board/     talking board UI and planchette animation
        registers/ live register table and type hypotheses
        export/    JSON, CSV and ESPHome exporters
        crypt/     virtual devices for judges without hardware
  mcp/             read-only MCP server for serial devices
  firmware/
    esp32-possessed/  ESP32 Modbus slave used in the demo
  docs/            diagrams and screenshots for the README
```

## Rules

- packages/codec has no dependencies on the web app, the MCP server or the firmware
- The web app talks to devices only through the transport interface, so the virtual devices and real hardware are interchangeable
- One device descriptor file per virtual device in apps/web/src/crypt/devices, in JSON
- The firmware register table is generated from the same descriptor format
- Never add .kiro to .gitignore
