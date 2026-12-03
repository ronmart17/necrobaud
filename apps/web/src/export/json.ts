import { framingLabel } from '../board/state';
import type { ExportInput, ExportRegister } from './model';
import { cleanText, toExportRegisters } from './model';

export const JSON_FORMAT = 'necrobaud.register-map';
export const JSON_VERSION = 1;

export interface RegisterMapJson {
  format: typeof JSON_FORMAT;
  version: typeof JSON_VERSION;
  note: string;
  device: {
    id: string;
    protocol: 'modbus-rtu';
    address: number;
    baud: number;
    dataBits: 7 | 8;
    parity: 'none' | 'even' | 'odd';
    stopBits: 1 | 2;
    framing: string;
  };
  registers: ExportRegister[];
}

export const HYPOTHESIS_NOTE =
  'Names, scales and units marked as hypothesis are guesses from deterministic rules, not facts. Verify before use.';

export function buildRegisterMap(input: ExportInput): RegisterMapJson {
  const { config, address } = input.found;
  return {
    format: JSON_FORMAT,
    version: JSON_VERSION,
    note: HYPOTHESIS_NOTE,
    device: {
      id: cleanText(input.deviceId),
      protocol: 'modbus-rtu',
      address,
      baud: config.baud,
      dataBits: config.dataBits,
      parity: config.parity,
      stopBits: config.stopBits,
      framing: framingLabel(config),
    },
    registers: toExportRegisters(input.registers),
  };
}

/** Pretty-printed JSON with a trailing newline. */
export function exportJson(input: ExportInput): string {
  return `${JSON.stringify(buildRegisterMap(input), null, 2)}\n`;
}
