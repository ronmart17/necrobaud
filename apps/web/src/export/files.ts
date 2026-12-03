import { exportCsv } from './csv';
import { exportEsphome } from './esphome';
import { exportJson } from './json';
import type { ExportInput } from './model';

export interface ExportFile {
  label: string;
  filename: string;
  mime: string;
  content: string;
}

/** The three downloads for one device. Pure; the browser part lives in ExportPanel. */
export function exportFiles(input: ExportInput): ExportFile[] {
  return [
    { label: 'Export JSON', filename: 'necrobaud-registers.json', mime: 'application/json', content: exportJson(input) },
    { label: 'Export CSV', filename: 'necrobaud-registers.csv', mime: 'text/csv', content: exportCsv(input) },
    { label: 'Export ESPHome YAML', filename: 'necrobaud-esphome.yaml', mime: 'text/yaml', content: exportEsphome(input) },
  ];
}
