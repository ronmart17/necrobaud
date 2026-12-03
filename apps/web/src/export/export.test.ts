import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { RegisterRow } from '../board/state';
import { exportCsv, csvCell, textCell } from './csv';
import { accuracyDecimals, exportEsphome, slugId } from './esphome';
import { exportJson } from './json';
import { toExportRegister } from './model';
import type { ExportInput } from './model';

const voltage: RegisterRow = {
  fn: 3,
  register: 0,
  raw: 2301,
  changed: false,
  hypothesis: {
    kind: 'hypothesis',
    source: 'rule',
    rule: 'mains-voltage',
    label: 'Mains voltage',
    unit: 'V',
    scale: 0.1,
    confidence: 'high',
    span: 1,
  },
};

const edited: RegisterRow = {
  fn: 4,
  register: 7,
  raw: 42,
  changed: true,
  name: 'Heatsink, "hot" side',
  scale: 0.5,
  unit: '°C',
};

const plain: RegisterRow = { fn: 3, register: 9, raw: 5, changed: false };

export const sample: ExportInput = {
  deviceId: 'possessed-inverter',
  found: { config: { baud: 9600, dataBits: 8, parity: 'even', stopBits: 1 }, address: 17 },
  registers: [voltage, edited, plain],
};

describe('toExportRegister', () => {
  it('prefers the user edits over the hypothesis', () => {
    const row: RegisterRow = { ...voltage, name: 'Grid', scale: 0.01, unit: 'kV' };
    const out = toExportRegister(row);
    expect(out).toMatchObject({ name: 'Grid', nameSource: 'user', scale: 0.01, unit: 'kV' });
    expect(out.hypothesis?.label).toBe('Mains voltage');
  });

  it('marks a guessed name as hypothesis and a bare register as none', () => {
    expect(toExportRegister(voltage).nameSource).toBe('hypothesis');
    expect(toExportRegister(plain)).toMatchObject({ name: 'Holding 9', nameSource: 'none', scale: 1 });
  });

  it('does not scale a 32-bit counter word without a user scale', () => {
    const counter: RegisterRow = {
      ...plain,
      hypothesis: { ...voltage.hypothesis!, span: 2, scale: 0.1, label: '32-bit counter' },
    };
    expect(toExportRegister(counter).scale).toBe(1);
  });
});

describe('exporters', () => {
  it('JSON snapshot', () => {
    expect(exportJson(sample)).toMatchSnapshot();
  });

  it('CSV snapshot', () => {
    expect(exportCsv(sample)).toMatchSnapshot();
  });

  it('ESPHome YAML snapshot', () => {
    expect(exportEsphome(sample)).toMatchSnapshot();
  });

  it('includes edits in every format', () => {
    expect(exportJson(sample)).toContain('Heatsink, \\"hot\\" side');
    expect(exportCsv(sample)).toContain('"Heatsink, ""hot"" side"');
    const doc = parse(exportEsphome(sample)) as { sensor: { name: string; unit_of_measurement?: string }[] };
    expect(doc.sensor[1]).toMatchObject({ name: 'Heatsink, "hot" side', unit_of_measurement: '°C' });
  });

  it('JSON parses back with the register count', () => {
    const doc = JSON.parse(exportJson(sample)) as { registers: unknown[]; device: { address: number } };
    expect(doc.registers).toHaveLength(3);
    expect(doc.device.address).toBe(17);
  });

  it('labels hypotheses in YAML and never uses write register types', () => {
    const yaml = exportEsphome(sample);
    expect(yaml).toContain('# Hypothesis (high confidence): Mains voltage');
    expect(yaml).not.toMatch(/register_type: (coil|write|discrete)/);
  });

  it('handles an empty map', () => {
    const empty: ExportInput = { ...sample, registers: [] };
    expect(parse(exportEsphome(empty))).toMatchObject({ sensor: [] });
    expect(exportCsv(empty).split('\r\n')).toHaveLength(2);
  });
});

describe('helpers', () => {
  it('quotes CSV cells and guards formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(textCell('=SUM(A1)')).toBe("'=SUM(A1)");
  });

  it('derives accuracy decimals from the scale', () => {
    expect([1, 0.1, 0.01, 2.5, 100].map(accuracyDecimals)).toEqual([0, 1, 2, 1, 0]);
  });

  it('makes safe ids', () => {
    expect(slugId('Possessed inverter!')).toBe('possessed_inverter');
    expect(slugId('9lives')).toBe('device_9lives');
    expect(slugId('')).toBe('device');
  });
});
