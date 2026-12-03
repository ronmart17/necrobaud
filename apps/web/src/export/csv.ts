import { framingLabel } from '../board/state';
import type { ExportInput, ExportRegister } from './model';
import { cleanText, toExportRegisters } from './model';

export const CSV_COLUMNS: readonly string[] = [
  'device',
  'slave_address',
  'baud',
  'framing',
  'register_type',
  'function',
  'address',
  'raw',
  'name',
  'name_source',
  'scale',
  'unit',
  'hypothesis',
  'hypothesis_rule',
  'confidence',
];

const FORMULA_START = /^[=+\-@]/;

/** Quotes a cell per RFC 4180 when needed. */
export function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Free text cell. A leading formula character gets a quote so spreadsheets keep it as text. */
export function textCell(value: string): string {
  return csvCell(FORMULA_START.test(value) ? `'${value}` : value);
}

function registerLine(input: ExportInput, register: ExportRegister): string {
  const { config, address } = input.found;
  const hypothesis = register.hypothesis;
  return [
    textCell(cleanText(input.deviceId)),
    String(address),
    String(config.baud),
    framingLabel(config),
    register.type,
    String(register.fn),
    String(register.address),
    String(register.raw),
    textCell(register.name),
    register.nameSource,
    String(register.scale),
    textCell(register.unit),
    textCell(hypothesis?.label ?? ''),
    textCell(hypothesis?.rule ?? ''),
    hypothesis?.confidence ?? '',
  ].join(',');
}

/** CSV with a header row and CRLF line ends. */
export function exportCsv(input: ExportInput): string {
  const lines = [
    CSV_COLUMNS.join(','),
    ...toExportRegisters(input.registers).map((r) => registerLine(input, r)),
  ];
  return `${lines.join('\r\n')}\r\n`;
}
