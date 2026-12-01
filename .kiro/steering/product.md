---
inclusion: always
---

# Product: Necrobaud

Necrobaud brings undocumented serial devices back to life. You plug in a machine whose manufacturer, manual or software no longer exists, and Necrobaud discovers how to talk to it: baud rate, framing, protocol, Modbus slave address and which registers respond. It then exports a register map you can use in modern tools.

## Users

- Repair technicians facing an orphaned inverter, meter, drive or controller
- Integrators and maintenance staff who must connect legacy equipment to new systems
- Home automation hobbyists with an RS-485 port and no documentation

## Core features

1. Summoning: scan baud rates and parity, listen for spontaneous traffic, probe common Modbus addresses
2. Interrogation: sweep register ranges and show live values
3. Hypotheses: guess type and scale of each register with a confidence level, using deterministic rules (no LLM in the app)
4. Resurrection: export the map as JSON, CSV and ESPHome modbus_controller YAML
5. Crypt: virtual devices in the browser so anyone can try it without hardware

## Hard rules

- READ ONLY. Necrobaud must never send a Modbus write function code (05, 06, 15, 16, 22, 23). This is tested as a property.
- Hypotheses are always shown as hypotheses, never as facts.
- No user data leaves the browser. No backend.

## Experience

The interface is an original spirit talking board. A planchette glides to each discovery. Do not use the word "Ouija" or copy any trademarked board design.

## Hackathon

Kiroween 2026, Resurrection category. Judges have no hardware, so the virtual devices are the default mode. The demo hardware is an ESP32 emulating a legacy device, and this is stated openly.
